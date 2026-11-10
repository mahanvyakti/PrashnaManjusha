import fs from 'node:fs';
import path from 'node:path';
import type { AssetRecord } from '@quiz/contracts';
import { sha256Hex } from '@quiz/domain';
import type { SqliteEventStore } from './SqliteEventStore';

export interface ImportAssetInput {
  originalFilename: string;
  mimeType: string;
  kind: AssetRecord['kind'];
  bytes: Uint8Array;
  tags?: string[];
  maxByteSizeLimit?: number;
}

export interface ImportAssetResult {
  asset: AssetRecord;
  deduplicatedExisting: boolean;
  warnings: string[];
}

const DEFAULT_HARD_LIMIT_BYTES = 25 * 1024 * 1024; // 25 MB (FR-P-032)
const DEFAULT_WARN_LIMIT_BYTES = 5 * 1024 * 1024; // 5 MB (FR-P-032)

/**
 * Content-Addressed Asset Library (FR-X-003, FR-P-030..034, FR-QB-036, T-19).
 * Stores media files by SHA-256 hash so moving source folders never breaks a quiz
 * and identical files are stored once while colliding filenames with different contents both survive.
 */
export class AssetStore {
  private readonly store?: SqliteEventStore;
  private readonly rawDb?: any;
  private readonly assetsDir: string;

  constructor(params: {
    store?: SqliteEventStore;
    db?: any;
    assetsDir?: string;
    assetsRootDir?: string;
  }) {
    this.store = params.store;
    this.rawDb = params.db;
    this.assetsDir = params.assetsDir ?? params.assetsRootDir ?? '';
    fs.mkdirSync(this.assetsDir, { recursive: true });
  }

  private getDb(): any {
    return this.store ? this.store.getRawDatabase() : this.rawDb;
  }

  public putAsset(input: {
    originalFileName: string;
    mimeType: string;
    bytes: Uint8Array;
  }): { assetId: string; sha256: string } {
    const res = this.importAsset({
      originalFilename: input.originalFileName,
      mimeType: input.mimeType,
      kind: input.mimeType.startsWith('audio/')
        ? 'AUDIO'
        : input.mimeType.startsWith('video/')
        ? 'VIDEO'
        : 'IMAGE',
      bytes: input.bytes,
    });
    return { assetId: res.asset.assetId, sha256: res.asset.sha256Hex };
  }

  public verifyAssetOnDisk(assetId: string): boolean {
    return this.verifyAssetIntegrity(assetId);
  }

  public importAsset(input: ImportAssetInput): ImportAssetResult {
    const maxLimit = input.maxByteSizeLimit ?? DEFAULT_HARD_LIMIT_BYTES;
    if (input.bytes.byteLength === 0) {
      throw new Error('Cannot import empty media file (0 bytes).');
    }
    if (input.bytes.byteLength > maxLimit) {
      throw new Error(
        `Media file '${input.originalFilename}' exceeds the 25 MB maximum size limit (${input.bytes.byteLength} bytes).`
      );
    }

    const warnings: string[] = [];
    if (input.bytes.byteLength > DEFAULT_WARN_LIMIT_BYTES) {
      warnings.push(
        `Media file '${input.originalFilename}' is larger than the recommended 5 MB (${Math.round(
          input.bytes.byteLength / (1024 * 1024)
        )} MB).`
      );
    }

    const sha256 = sha256Hex(input.bytes);
    const assetId = `sha256_${sha256}`;
    const ext = path.extname(input.originalFilename).toLowerCase() || '.bin';
    const destPath = path.join(this.assetsDir, `${assetId}${ext}`);

    const db = this.getDb();
    const existing = db
      .prepare(`SELECT * FROM assets WHERE sha256_hex = ?`)
      .get(sha256) as Record<string, any> | undefined;

    if (!fs.existsSync(destPath)) {
      fs.writeFileSync(destPath, input.bytes);
    }

    if (existing) {
      return {
        asset: {
          assetId: String(existing.asset_id),
          originalFilename: String(existing.original_filename),
          mimeType: String(existing.mime_type),
          kind: existing.kind,
          byteSize: Number(existing.byte_size),
          sha256Hex: String(existing.sha256_hex),
          tags: JSON.parse(String(existing.tags_json)),
          createdAtIso: String(existing.created_at_iso),
        },
        deduplicatedExisting: true,
        warnings,
      };
    }

    const nowIso = new Date().toISOString();
    const tags = input.tags ?? [];
    db.prepare(
      `INSERT INTO assets (asset_id, original_filename, mime_type, kind, byte_size, sha256_hex, tags_json, created_at_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      assetId,
      input.originalFilename,
      input.mimeType,
      input.kind,
      input.bytes.byteLength,
      sha256,
      JSON.stringify(tags),
      nowIso
    );

    return {
      asset: {
        assetId,
        originalFilename: input.originalFilename,
        mimeType: input.mimeType,
        kind: input.kind,
        byteSize: input.bytes.byteLength,
        sha256Hex: sha256,
        tags,
        createdAtIso: nowIso,
      },
      deduplicatedExisting: false,
      warnings,
    };
  }

  public verifyAssetIntegrity(assetId: string): boolean {
    const db = this.getDb();
    const row = db
      .prepare(`SELECT * FROM assets WHERE asset_id = ?`)
      .get(assetId) as Record<string, any> | undefined;
    if (!row) return false;
    const ext = path.extname(String(row.original_filename)).toLowerCase() || '.bin';
    const filePath = path.join(this.assetsDir, `${assetId}${ext}`);
    if (!fs.existsSync(filePath)) return false;
    const bytes = fs.readFileSync(filePath);
    return sha256Hex(bytes) === String(row.sha256_hex);
  }
}
