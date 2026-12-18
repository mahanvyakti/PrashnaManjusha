import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';
import {
  installLicenseString,
  loadInstalledLicense,
  removeInstalledLicense,
  signLicensePayload,
  verifyLicenseDocument,
  // @ts-expect-error - ESM .mjs runtime module
} from '../src/main/LicenseService.mjs';

const tempDirs: string[] = [];
function mkTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const d of tempDirs) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
});

describe('Offline Ed25519 .pmlicense Cryptographic Verification & Persistence', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  it('verifies a validly signed SCHOOL_LIFETIME license and rejects any 1-byte payload tampering', () => {
    const signed = signLicensePayload(
      {
        licenseId: 'PM-2026-BVM-001',
        schoolName: 'Bal Vidyamandir High School, Parbhani',
        city: 'Parbhani',
        edition: 'SCHOOL_LIFETIME',
        issuedAtIso: '2026-12-18T00:00:00Z',
        expiresAtIso: null,
        issuedBy: 'Rajan Gaul',
      },
      privateKey
    );

    const ok = verifyLicenseDocument(signed, { publicKeyPem: publicKey });
    expect(ok.valid).toBe(true);
    expect(ok.status).toBe('VALID');
    expect(ok.license?.schoolName).toBe('Bal Vidyamandir High School, Parbhani');

    // Tamper schoolName by 1 character -> MUST fail as TAMPERED!
    const tamperedSchool = {
      ...signed,
      payload: { ...signed.payload, schoolName: 'Other School, Pune' },
    };
    const bad1 = verifyLicenseDocument(tamperedSchool, { publicKeyPem: publicKey });
    expect(bad1.valid).toBe(false);
    expect(bad1.status).toBe('TAMPERED');

    // Forged with an attacker's Ed25519 keypair -> MUST fail as TAMPERED!
    const attacker = crypto.generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const forged = signLicensePayload(signed.payload, attacker.privateKey);
    const bad2 = verifyLicenseDocument(forged, { publicKeyPem: publicKey });
    expect(bad2.valid).toBe(false);
    expect(bad2.status).toBe('TAMPERED');
  });

  it('detects expired annual licenses and flags >24h backwards clock rollback', () => {
    const signed = signLicensePayload(
      {
        licenseId: 'PM-2026-ANN-002',
        schoolName: 'Saraswati Vidyalaya',
        city: 'Pune',
        edition: 'SCHOOL_ANNUAL',
        issuedAtIso: '2026-01-01T00:00:00Z',
        expiresAtIso: '2026-12-31T23:59:59Z',
      },
      privateKey
    );

    const expired = verifyLicenseDocument(signed, {
      publicKeyPem: publicKey,
      nowMs: Date.parse('2027-01-05T00:00:00Z'),
    });
    expect(expired.valid).toBe(false);
    expect(expired.status).toBe('EXPIRED');

    // Clock rolled back by 5 days relative to lastSeenUtcMs
    const rollback = verifyLicenseDocument(signed, {
      publicKeyPem: publicKey,
      nowMs: Date.parse('2026-06-01T00:00:00Z'),
      lastSeenUtcMs: Date.parse('2026-06-06T00:00:00Z'),
    });
    expect(rollback.valid).toBe(true);
    expect(rollback.clockWarning).toBeTruthy();
  });

  it('supports drop-in auto-copy to persistent userData, install/remove, and defaults cleanly to DEMO', () => {
    const dataDir = mkTmp('pm-lic-data-');
    const appRoot = mkTmp('pm-lic-app-');

    // 1. Fresh install with no license -> DEMO mode
    const fresh = loadInstalledLicense({ dataDir, appRoot }, { publicKeyPem: publicKey });
    expect(fresh.status).toBe('DEMO');
    expect(fresh.valid).toBe(false);

    // 2. Drop-in PrashnaManjusha.pmlicense in appRoot -> auto-copies to persistent dataDir/license.pmlicense
    const signed = signLicensePayload(
      {
        licenseId: 'PM-2026-DROP-003',
        schoolName: 'Drop-In School',
        city: 'Mumbai',
        edition: 'SCHOOL_LIFETIME',
        issuedAtIso: '2026-12-18T00:00:00Z',
        expiresAtIso: null,
      },
      privateKey
    );
    fs.writeFileSync(path.join(appRoot, 'PrashnaManjusha.pmlicense'), JSON.stringify(signed), 'utf8');

    const loaded = loadInstalledLicense({ dataDir, appRoot }, { publicKeyPem: publicKey });
    expect(loaded.valid).toBe(true);
    expect(loaded.license?.schoolName).toBe('Drop-In School');
    expect(fs.existsSync(path.join(dataDir, 'license.pmlicense'))).toBe(true);

    // 3. Remove license -> returns to DEMO cleanly
    const removed = removeInstalledLicense(dataDir);
    expect(removed.status).toBe('DEMO');
    expect(fs.existsSync(path.join(dataDir, 'license.pmlicense'))).toBe(false);

    // 4. Reject invalid install without writing file
    const badInstall = installLicenseString('{"not":"valid"}', dataDir, { publicKeyPem: publicKey });
    expect(badInstall.valid).toBe(false);
    expect(fs.existsSync(path.join(dataDir, 'license.pmlicense'))).toBe(false);
  });

  it('CLI scripts/generate-license.mjs issues a real .pmlicense verified by embedded licensePublicKey.mjs', () => {
    const outDir = mkTmp('pm-lic-cli-');
    const outFile = path.join(outDir, 'bvm.pmlicense');
    const cliScript = path.resolve(__dirname, '../../../scripts/generate-license.mjs');

    execFileSync(
      process.execPath,
      [cliScript, '--school', 'Bal Vidyamandir, Parbhani', '--city', 'Parbhani', '--edition', 'SCHOOL_LIFETIME', '--out', outFile],
      { encoding: 'utf8' }
    );

    expect(fs.existsSync(outFile)).toBe(true);
    const raw = fs.readFileSync(outFile, 'utf8');
    // Uses the real embedded LICENSE_PUBLIC_KEY_PEM by default!
    const verified = verifyLicenseDocument(raw);
    expect(verified.valid).toBe(true);
    expect(verified.license?.schoolName).toBe('Bal Vidyamandir, Parbhani');
  });
});
