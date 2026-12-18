import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const keysDir = path.join(repoRoot, '.license-keys');
const privateKeyPath = path.join(keysDir, 'private.pem');
const publicKeyModulePath = path.join(repoRoot, 'packages', 'app-desktop', 'src', 'main', 'licensePublicKey.mjs');

const force = process.argv.includes('--force');

if (fs.existsSync(privateKeyPath) && !force) {
  console.log(`[license:keygen] Private key already exists at ${privateKeyPath}.`);
  console.log('[license:keygen] Refusing to overwrite existing signing key (pass --force ONLY if you intentionally want to rotate keys and invalidate previous licenses).');
  process.exit(0);
}

fs.mkdirSync(keysDir, { recursive: true });
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

fs.writeFileSync(privateKeyPath, privateKey, { encoding: 'utf8', mode: 0o600 });

const pubModule = `// Auto-generated Ed25519 public key for verifying PrashnaManjusha (.pmlicense) files.
// SAFE to commit and distribute. Keep .license-keys/private.pem strictly secret on your developer PC!
export const LICENSE_PUBLIC_KEY_PEM = ${JSON.stringify(publicKey)};
`;
fs.writeFileSync(publicKeyModulePath, pubModule, 'utf8');

console.log(`[license:keygen] Generated Ed25519 keypair successfully!`);
console.log(`  - Secret Private Key (KEEP SAFE, GITIGNORED): ${privateKeyPath}`);
console.log(`  - Embedded Public Key (Committed & Bundled):  ${publicKeyModulePath}`);
