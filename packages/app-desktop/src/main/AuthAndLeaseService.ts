import crypto from 'node:crypto';
import type { RoleType } from '@quiz/contracts';

export interface HashedSecret {
  saltHex: string;
  derivedKeyHex: string;
  params: { N: number; r: number; p: number; keylen: number };
}

export interface SessionRecord {
  sessionToken: string;
  deviceId: string;
  deviceName: string;
  role: Extract<RoleType, 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER'>;
  createdAtMs: number;
  lastHeartbeatMs: number;
}

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, keylen: 64, maxmem: 32 * 1024 * 1024 };
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60_000; // 60s lockout (FR-R-002, EARS-R-002)
const LEASE_HEARTBEAT_TIMEOUT_MS = 5_000; // 5s Wi-Fi drop timeout (EARS-R-004)

export function hashPinOrPassword(secret: string, saltHex?: string): HashedSecret {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(secret, salt, SCRYPT_PARAMS.keylen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
    maxmem: SCRYPT_PARAMS.maxmem,
  });
  return {
    saltHex: salt.toString('hex'),
    derivedKeyHex: derived.toString('hex'),
    params: {
      N: SCRYPT_PARAMS.N,
      r: SCRYPT_PARAMS.r,
      p: SCRYPT_PARAMS.p,
      keylen: SCRYPT_PARAMS.keylen,
    },
  };
}

export function verifyPinOrPassword(secret: string, stored: HashedSecret): boolean {
  const candidate = hashPinOrPassword(secret, stored.saltHex);
  const a = Buffer.from(candidate.derivedKeyHex, 'hex');
  const b = Buffer.from(stored.derivedKeyHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class AuthAndLeaseService {
  private roleSecrets: Record<'ADMIN' | 'CONDUCTOR' | 'SCORER', HashedSecret>;
  private failedAttemptsByRole: Record<string, { count: number; lockedUntilMs: number }> = {};
  private sessionsByToken: Map<string, SessionRecord> = new Map();
  private activeConductorDeviceId: string = 'HOST_LOCAL';
  private leaseHistory: Array<{ fromDeviceId: string; toDeviceId: string; atIso: string; reason: string }> = [];

  constructor(initialPins?: { adminPin?: string; conductorPin?: string; scorerPin?: string }) {
    this.roleSecrets = {
      ADMIN: hashPinOrPassword(initialPins?.adminPin ?? 'admin1234'),
      CONDUCTOR: hashPinOrPassword(initialPins?.conductorPin ?? '1111'),
      SCORER: hashPinOrPassword(initialPins?.scorerPin ?? '2222'),
    };
  }

  public authenticateSession(params: {
    role: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER';
    pin?: string;
    deviceName: string;
    deviceId?: string;
    nowMs?: number;
  }):
    | {
        ok: true;
        statusCode: 200;
        sessionToken: string;
        deviceId: string;
        role: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'VIEWER';
        holdsConductorLease: boolean;
      }
    | {
        ok: false;
        statusCode: 401 | 423;
        errorCode: 'ERR_UNAUTHENTICATED' | 'ERR_ROLE_LOCKED_OUT';
        lockedRemainingMs?: number;
      } {
    const nowMs = params.nowMs ?? Date.now();
    const role = params.role;

    if (role !== 'VIEWER') {
      const failState = this.failedAttemptsByRole[role] ?? { count: 0, lockedUntilMs: 0 };
      if (failState.lockedUntilMs > nowMs) {
        return {
          ok: false,
          statusCode: 423,
          errorCode: 'ERR_ROLE_LOCKED_OUT',
          lockedRemainingMs: failState.lockedUntilMs - nowMs,
        };
      }

      const valid = verifyPinOrPassword(params.pin ?? '', this.roleSecrets[role]);
      if (!valid) {
        const newCount = failState.count + 1;
        const lockedUntilMs = newCount >= MAX_FAILED_ATTEMPTS ? nowMs + LOCKOUT_DURATION_MS : 0;
        this.failedAttemptsByRole[role] = { count: newCount, lockedUntilMs };

        if (lockedUntilMs > nowMs) {
          return {
            ok: false,
            statusCode: 423,
            errorCode: 'ERR_ROLE_LOCKED_OUT',
            lockedRemainingMs: LOCKOUT_DURATION_MS,
          };
        }

        return {
          ok: false,
          statusCode: 401,
          errorCode: 'ERR_UNAUTHENTICATED',
        };
      }

      this.failedAttemptsByRole[role] = { count: 0, lockedUntilMs: 0 };
    }

    const deviceId = params.deviceId ?? `dev-${crypto.randomUUID().slice(0, 8)}`;
    const sessionToken = `tok-${crypto.randomUUID()}`;
    const session: SessionRecord = {
      sessionToken,
      deviceId,
      deviceName: params.deviceName,
      role,
      createdAtMs: nowMs,
      lastHeartbeatMs: nowMs,
    };
    this.sessionsByToken.set(sessionToken, session);

    return {
      ok: true,
      statusCode: 200,
      sessionToken,
      deviceId,
      role,
      holdsConductorLease: this.activeConductorDeviceId === deviceId,
    };
  }

  public getSession(sessionToken?: string): SessionRecord | undefined {
    if (!sessionToken) return undefined;
    const clean = sessionToken.replace(/^Bearer\s+/i, '').trim();
    return this.sessionsByToken.get(clean);
  }

  public getActiveConductorDeviceId(nowMs = Date.now()): string {
    this.checkHeartbeatTimeout(nowMs);
    return this.activeConductorDeviceId;
  }

  public recordHeartbeat(deviceId: string, nowMs = Date.now()): void {
    for (const s of this.sessionsByToken.values()) {
      if (s.deviceId === deviceId) {
        s.lastHeartbeatMs = nowMs;
      }
    }
  }

  public checkHeartbeatTimeout(nowMs = Date.now()): boolean {
    if (this.activeConductorDeviceId === 'HOST_LOCAL') return false;

    let latestHeartbeat = 0;
    for (const s of this.sessionsByToken.values()) {
      if (s.deviceId === this.activeConductorDeviceId && s.lastHeartbeatMs > latestHeartbeat) {
        latestHeartbeat = s.lastHeartbeatMs;
      }
    }

    if (latestHeartbeat === 0 || nowMs - latestHeartbeat > LEASE_HEARTBEAT_TIMEOUT_MS) {
      const prev = this.activeConductorDeviceId;
      this.activeConductorDeviceId = 'HOST_LOCAL';
      this.leaseHistory.push({
        fromDeviceId: prev,
        toDeviceId: 'HOST_LOCAL',
        atIso: new Date(nowMs).toISOString(),
        reason: 'HEARTBEAT_TIMEOUT_AUTO_REVERT',
      });
      return true;
    }
    return false;
  }

  public takeoverConductorLease(params: {
    sessionToken?: string;
    deviceId?: string;
    pin: string;
    nowMs?: number;
  }):
    | { ok: true; statusCode: 200; activeConductorDeviceId: string }
    | { ok: false; statusCode: 401 | 403; errorCode: 'ERR_UNAUTHENTICATED' | 'ERR_ROLE_FORBIDDEN' } {
    const nowMs = params.nowMs ?? Date.now();
    const session = this.getSession(params.sessionToken);
    const targetDeviceId = params.deviceId ?? session?.deviceId;

    if (!targetDeviceId || (session && session.role !== 'CONDUCTOR' && session.role !== 'ADMIN')) {
      return { ok: false, statusCode: 403, errorCode: 'ERR_ROLE_FORBIDDEN' };
    }

    const pinValid =
      verifyPinOrPassword(params.pin, this.roleSecrets.CONDUCTOR) ||
      verifyPinOrPassword(params.pin, this.roleSecrets.ADMIN);

    if (!pinValid) {
      return { ok: false, statusCode: 401, errorCode: 'ERR_UNAUTHENTICATED' };
    }

    const prev = this.activeConductorDeviceId;
    this.activeConductorDeviceId = targetDeviceId;
    this.recordHeartbeat(targetDeviceId, nowMs);
    this.leaseHistory.push({
      fromDeviceId: prev,
      toDeviceId: targetDeviceId,
      atIso: new Date(nowMs).toISOString(),
      reason: 'EXPLICIT_PIN_TAKEOVER',
    });

    return {
      ok: true,
      statusCode: 200,
      activeConductorDeviceId: this.activeConductorDeviceId,
    };
  }

  public reclaimHostControl(nowMs = Date.now()): void {
    const prev = this.activeConductorDeviceId;
    this.activeConductorDeviceId = 'HOST_LOCAL';
    this.leaseHistory.push({
      fromDeviceId: prev,
      toDeviceId: 'HOST_LOCAL',
      atIso: new Date(nowMs).toISOString(),
      reason: 'HOST_IMMEDIATE_RECLAIM',
    });
  }

  public getConnectedDevices(): Array<{
    deviceId: string;
    deviceName: string;
    role: string;
    lastHeartbeatMs: number;
    holdsLease: boolean;
  }> {
    return Array.from(this.sessionsByToken.values()).map((s) => ({
      deviceId: s.deviceId,
      deviceName: s.deviceName,
      role: s.role,
      lastHeartbeatMs: s.lastHeartbeatMs,
      holdsLease: this.activeConductorDeviceId === s.deviceId,
    }));
  }
}
