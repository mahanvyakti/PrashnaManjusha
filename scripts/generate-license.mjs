import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { signLicensePayload, VALID_EDITIONS } from '../packages/app-desktop/src/main/LicenseService.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const privateKeyPath = path.join(repoRoot, '.license-keys', 'private.pem');

function getArg(flag, fallback = '') {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1].trim() : fallback;
}

const schoolName = getArg('--school');
const city = getArg('--city', 'Parbhani');
const edition = getArg('--edition', 'SCHOOL_LIFETIME');
const daysValidStr = getArg('--days', '');
const licenseId =
  getArg('--id') ||
  `PM-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
const outPath = getArg('--out');

if (!schoolName) {
  console.error('Usage: npm run license:issue -- --school "School Name" [--city "Parbhani"] [--edition SCHOOL_LIFETIME|SCHOOL_ANNUAL] [--days 365] [--out path/to/file.pmlicense]');
  process.exit(1);
}

if (!VALID_EDITIONS.includes(edition)) {
  console.error(`Invalid --edition "${edition}". Allowed: ${VALID_EDITIONS.join(', ')}`);
  process.exit(1);
}

if (!fs.existsSync(privateKeyPath)) {
  console.error(`Private signing key not found at ${privateKeyPath}. Run "npm run license:keygen" first.`);
  process.exit(1);
}

const privateKeyPem = fs.readFileSync(privateKeyPath, 'utf8');
const now = new Date();
let expiresAtIso = null;
if (daysValidStr) {
  const days = Number(daysValidStr);
  if (!Number.isFinite(days) || days <= 0) {
    console.error('--days must be a positive number.');
    process.exit(1);
  }
  expiresAtIso = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
} else if (edition === 'SCHOOL_ANNUAL') {
  expiresAtIso = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
}

const payload = {
  licenseId,
  schoolName,
  city,
  edition,
  issuedAtIso: now.toISOString(),
  expiresAtIso,
  issuedBy: 'Rajan Gaul',
  contactEmail: 'rajan.gaul123@gmail.com',
};

const signedDoc = signLicensePayload(payload, privateKeyPem);
const safeSlug = schoolName.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36);
const finalOut = outPath
  ? path.resolve(repoRoot, outPath)
  : path.join(repoRoot, 'release', `${safeSlug}-${licenseId}.pmlicense`);

fs.mkdirSync(path.dirname(finalOut), { recursive: true });
fs.writeFileSync(finalOut, `${JSON.stringify(signedDoc, null, 2)}\n`, 'utf8');

console.log(`[license:issue] Signed license created successfully!`);
console.log(`  - School:     ${schoolName} (${city})`);
console.log(`  - License ID: ${licenseId}`);
console.log(`  - Edition:    ${edition}${expiresAtIso ? ` (Expires ${expiresAtIso.slice(0, 10)})` : ' (Lifetime)'}`);
console.log(`  - File:       ${finalOut}`);
