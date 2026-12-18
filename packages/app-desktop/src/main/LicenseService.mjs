import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { LICENSE_PUBLIC_KEY_PEM } from './licensePublicKey.mjs';

export const LICENSE_FORMAT_V1 = 'PRASHNAMANJUSHA_LICENSE_V1';

export const VALID_EDITIONS = ['SCHOOL_LIFETIME', 'SCHOOL_ANNUAL', 'DISTRICT_MULTI_SCHOOL'];

/**
 * Produces a deterministic, sorted-key canonical JSON string for cryptographic signing & verification.
 * Any 1-byte change to any payload field invalidates the Ed25519 signature immediately.
 */
export function canonicalizeLicensePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('License payload must be a plain object.');
  }
  const sorted = {};
  for (const key of Object.keys(payload).sort()) {
    sorted[key] = payload[key] === undefined ? null : payload[key];
  }
  return JSON.stringify(sorted);
}

/**
 * Signs a license payload using an Ed25519 private key PEM (used ONLY by developer CLI / tests).
 */
export function signLicensePayload(payload, privateKeyPem) {
  const canonical = canonicalizeLicensePayload(payload);
  const sig = crypto.sign(null, Buffer.from(canonical, 'utf8'), privateKeyPem);
  return {
    format: LICENSE_FORMAT_V1,
    payload: JSON.parse(canonical),
    signatureBase64: sig.toString('base64'),
  };
}

/**
 * Verifies a parsed or raw JSON `.pmlicense` string offline using the embedded Ed25519 public key.
 * Checks format, required fields, cryptographic signature, expiration date, and optional clock rollback.
 */
export function verifyLicenseDocument(rawInput, options = {}) {
  const publicKeyPem = options.publicKeyPem || LICENSE_PUBLIC_KEY_PEM;
  const nowMs = typeof options.nowMs === 'number' ? options.nowMs : Date.now();
  const lastSeenUtcMs = typeof options.lastSeenUtcMs === 'number' ? options.lastSeenUtcMs : null;

  let doc;
  try {
    doc = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
  } catch {
    return {
      status: 'INVALID',
      valid: false,
      error: 'License file is not valid JSON.',
      license: null,
    };
  }

  if (!doc || typeof doc !== 'object' || doc.format !== LICENSE_FORMAT_V1) {
    return {
      status: 'INVALID',
      valid: false,
      error: 'Unrecognized license format. Expected a PrashnaManjusha (.pmlicense) file.',
      license: null,
    };
  }

  const { payload, signatureBase64 } = doc;
  if (!payload || typeof payload !== 'object' || typeof signatureBase64 !== 'string' || !signatureBase64.trim()) {
    return {
      status: 'INVALID',
      valid: false,
      error: 'License file is missing payload or cryptographic signature.',
      license: null,
    };
  }

  if (!payload.licenseId || !payload.schoolName || !payload.issuedAtIso) {
    return {
      status: 'INVALID',
      valid: false,
      error: 'License payload is missing required schoolName, licenseId, or issuedAtIso.',
      license: null,
    };
  }

  let sigOk = false;
  try {
    const canonical = canonicalizeLicensePayload(payload);
    const sigBuf = Buffer.from(signatureBase64, 'base64');
    sigOk = crypto.verify(null, Buffer.from(canonical, 'utf8'), publicKeyPem, sigBuf);
  } catch {
    sigOk = false;
  }

  if (!sigOk) {
    return {
      status: 'TAMPERED',
      valid: false,
      error: 'Cryptographic signature verification failed — license file was modified or forged.',
      license: null,
    };
  }

  // Check expiry for time-bound editions (SCHOOL_LIFETIME has expiresAtIso = null)
  let clockWarning = null;
  if (payload.expiresAtIso) {
    const expMs = Date.parse(String(payload.expiresAtIso));
    if (Number.isNaN(expMs)) {
      return {
        status: 'INVALID',
        valid: false,
        error: 'License expiration date is malformed.',
        license: null,
      };
    }
    if (nowMs > expMs) {
      return {
        status: 'EXPIRED',
        valid: false,
        error: `License for "${payload.schoolName}" expired on ${String(payload.expiresAtIso).slice(0, 10)}. Contact Rajan Gaul (rajan.gaul123@gmail.com) to renew.`,
        license: payload,
      };
    }
    // Gentle clock-rollback detection (> 24h backwards jump on an expiring license)
    if (lastSeenUtcMs !== null && nowMs < lastSeenUtcMs - 24 * 60 * 60 * 1000) {
      clockWarning = 'System clock appears to have moved backwards. Please verify your PC date and time.';
    }
  }

  return {
    status: 'VALID',
    valid: true,
    error: null,
    clockWarning,
    license: {
      licenseId: String(payload.licenseId),
      schoolName: String(payload.schoolName),
      city: String(payload.city || ''),
      edition: String(payload.edition || 'SCHOOL_LIFETIME'),
      issuedAtIso: String(payload.issuedAtIso),
      expiresAtIso: payload.expiresAtIso ? String(payload.expiresAtIso) : null,
      issuedBy: String(payload.issuedBy || 'Rajan Gaul'),
    },
  };
}

/**
 * Locates & verifies the installed `.pmlicense` file from persistent userData (preferred)
 * or drop-in appRoot / bundle directory (auto-copies valid drop-in license to userData).
 */
export function loadInstalledLicense(paths, options = {}) {
  const { dataDir, appRoot } = paths;
  const primaryPath = path.join(dataDir, 'license.pmlicense');

  const dropInCandidates = [
    path.join(dataDir, 'PrashnaManjusha.pmlicense'),
    appRoot ? path.join(appRoot, 'license.pmlicense') : null,
    appRoot ? path.join(appRoot, 'PrashnaManjusha.pmlicense') : null,
    appRoot ? path.join(path.dirname(appRoot), 'license.pmlicense') : null,
    appRoot ? path.join(path.dirname(appRoot), 'PrashnaManjusha.pmlicense') : null,
  ].filter(Boolean);

  let sourcePath = null;
  if (fs.existsSync(primaryPath)) {
    sourcePath = primaryPath;
  } else {
    for (const candidate of dropInCandidates) {
      if (fs.existsSync(candidate)) {
        sourcePath = candidate;
        break;
      }
    }
  }

  if (!sourcePath) {
    return {
      status: 'DEMO',
      valid: false,
      error: null,
      clockWarning: null,
      license: null,
      sourcePath: null,
    };
  }

  const raw = fs.readFileSync(sourcePath, 'utf8');
  const verified = verifyLicenseDocument(raw, options);

  // If loaded from a drop-in folder and valid, copy into persistent userData so future upgrades keep it!
  if (verified.valid && sourcePath !== primaryPath) {
    try {
      fs.mkdirSync(path.dirname(primaryPath), { recursive: true });
      fs.writeFileSync(primaryPath, raw, 'utf8');
    } catch {
      // non-fatal
    }
  }

  return {
    ...verified,
    sourcePath: verified.valid ? primaryPath : sourcePath,
  };
}

/**
 * Validates and installs a `.pmlicense` JSON string into persistent userData.
 */
export function installLicenseString(rawText, dataDir, options = {}) {
  const verified = verifyLicenseDocument(rawText, options);
  if (!verified.valid) {
    return verified;
  }
  const destPath = path.join(dataDir, 'license.pmlicense');
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, rawText, 'utf8');
  return { ...verified, sourcePath: destPath };
}

/**
 * Removes installed license from persistent userData (returns to Evaluation / Demo Mode).
 */
export function removeInstalledLicense(dataDir) {
  const primaryPath = path.join(dataDir, 'license.pmlicense');
  if (fs.existsSync(primaryPath)) {
    fs.rmSync(primaryPath, { force: true });
  }
  return { status: 'DEMO', valid: false, error: null, license: null };
}
