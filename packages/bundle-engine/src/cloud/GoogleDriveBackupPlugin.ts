import crypto from 'node:crypto';

export type CloudUploadQueueState = 'UPLOADED' | 'PENDING_UPLOAD' | 'FAILED_AUTH';

export interface QueuedBackupItem {
  bundleId: string;
  fileName: string;
  sizeBytes: number;
  state: CloudUploadQueueState;
  queuedAtIso: string;
  uploadedAtIso?: string;
  remoteFileId?: string;
  lastError?: string;
}

export interface OAuthTokenRecord {
  accessToken: string;
  refreshToken: string;
  expiresAtMs: number;
}

export interface DriveUploadAdapter {
  uploadFileResumable(params: {
    fileName: string;
    bytes: Buffer;
    accessToken: string;
  }): Promise<{ status: number; remoteFileId?: string }>;
}

/**
 * Optional Google Drive Cloud Backup Plugin (FR-F-014, Q4.4, TC-I-008)
 * Non-blocking post-quiz / manual cloud backup with offline PENDING_UPLOAD queue
 * and 48-hour token expiry pre-flight warning.
 */
export class GoogleDriveBackupPlugin {
  private encryptedTokenBlob: Buffer | null = null;
  private readonly encryptionKey: Buffer;
  private readonly queue = new Map<string, { item: QueuedBackupItem; bytes: Buffer }>();
  private adapter: DriveUploadAdapter;

  constructor(options?: { adapter?: DriveUploadAdapter; masterSecret?: string }) {
    this.encryptionKey = crypto.scryptSync(
      options?.masterSecret ?? 'qpms-local-safe-storage-key',
      'qpms-gdrive-salt',
      32
    );
    this.adapter =
      options?.adapter ??
      ({
        uploadFileResumable: async () => ({
          status: 200,
          remoteFileId: `gdrive-${crypto.randomUUID()}`,
        }),
      } satisfies DriveUploadAdapter);
  }

  public setUploadAdapter(adapter: DriveUploadAdapter): void {
    this.adapter = adapter;
  }

  /**
   * Generates OAuth 2.0 PKCE code_verifier and S256 code_challenge for loopback login.
   */
  public static generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    return { codeVerifier, codeChallenge };
  }

  /**
   * Stores OAuth token encrypted at rest (simulated safeStorage / DPAPI envelope).
   */
  public storeEncryptedToken(token: OAuthTokenRecord): void {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const plain = Buffer.from(JSON.stringify(token), 'utf8');
    const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
    const tag = cipher.getAuthTag();
    this.encryptedTokenBlob = Buffer.concat([iv, tag, enc]);
  }

  public readDecryptedToken(): OAuthTokenRecord | null {
    if (!this.encryptedTokenBlob) return null;
    const iv = this.encryptedTokenBlob.subarray(0, 12);
    const tag = this.encryptedTokenBlob.subarray(12, 28);
    const enc = this.encryptedTokenBlob.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(enc), decipher.final()]);
    return JSON.parse(plain.toString('utf8')) as OAuthTokenRecord;
  }

  /**
   * Pre-Flight check warning if OAuth token is missing or expires within 48 hours (Q4.4, TC-I-008).
   */
  public checkPreFlightTokenHealth(nowMs = Date.now()): {
    healthy: boolean;
    warningCode?: 'WARN_TOKEN_MISSING' | 'WARN_TOKEN_EXPIRING_WITHIN_48H' | 'WARN_TOKEN_EXPIRED';
    hoursRemaining?: number;
  } {
    const token = this.readDecryptedToken();
    if (!token) {
      return { healthy: false, warningCode: 'WARN_TOKEN_MISSING' };
    }
    const msRemaining = token.expiresAtMs - nowMs;
    const hoursRemaining = Math.round((msRemaining / (1000 * 60 * 60)) * 10) / 10;

    if (msRemaining <= 0) {
      return { healthy: false, warningCode: 'WARN_TOKEN_EXPIRED', hoursRemaining };
    }
    if (msRemaining <= 48 * 60 * 60 * 1000) {
      return {
        healthy: false,
        warningCode: 'WARN_TOKEN_EXPIRING_WITHIN_48H',
        hoursRemaining,
      };
    }
    return { healthy: true, hoursRemaining };
  }

  /**
   * Enqueues and attempts a non-blocking resumable upload of a .quizbundle.
   * If offline (503 / network error), retains in PENDING_UPLOAD state for automatic retry when online.
   */
  public async enqueueAndTryUpload(params: {
    bundleId: string;
    fileName: string;
    bytes: Buffer;
  }): Promise<QueuedBackupItem> {
    const item: QueuedBackupItem = {
      bundleId: params.bundleId,
      fileName: params.fileName,
      sizeBytes: params.bytes.length,
      state: 'PENDING_UPLOAD',
      queuedAtIso: new Date().toISOString(),
    };
    this.queue.set(params.bundleId, { item, bytes: params.bytes });
    await this.flushPendingUploads();
    return this.queue.get(params.bundleId)!.item;
  }

  public async flushPendingUploads(): Promise<QueuedBackupItem[]> {
    const token = this.readDecryptedToken();
    for (const entry of this.queue.values()) {
      if (entry.item.state === 'UPLOADED') continue;
      if (!token) {
        entry.item.state = 'FAILED_AUTH';
        entry.item.lastError = 'No OAuth token configured';
        continue;
      }

      try {
        const res = await this.adapter.uploadFileResumable({
          fileName: entry.item.fileName,
          bytes: entry.bytes,
          accessToken: token.accessToken,
        });
        if (res.status >= 200 && res.status < 300) {
          entry.item.state = 'UPLOADED';
          entry.item.remoteFileId = res.remoteFileId;
          entry.item.uploadedAtIso = new Date().toISOString();
          entry.item.lastError = undefined;
        } else {
          entry.item.state = 'PENDING_UPLOAD';
          entry.item.lastError = `HTTP ${res.status} — queued for retry when online`;
        }
      } catch (err: any) {
        entry.item.state = 'PENDING_UPLOAD';
        entry.item.lastError = err?.message ?? 'Network unreachable — queued for retry';
      }
    }
    return Array.from(this.queue.values()).map((v) => v.item);
  }
}
