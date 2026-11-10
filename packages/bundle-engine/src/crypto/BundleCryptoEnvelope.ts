import crypto from 'node:crypto';

const MAGIC_HEADER = Buffer.from('QPMS_ENC_V1', 'ascii'); // 11 bytes
const SALT_BYTES = 16;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const HEADER_TOTAL_BYTES = MAGIC_HEADER.length + SALT_BYTES + IV_BYTES + AUTH_TAG_BYTES; // 55 bytes

/**
 * Encrypts a binary payload into the authenticated QPMS_ENC_V1 envelope
 * using scrypt (N=16384, r=8, p=1) + AES-256-GCM (FR-QB-023, EARS-B-005, AC-23).
 */
export function encryptBundlePayload(plainBuffer: Buffer, passphrase: string): Buffer {
  if (!passphrase || passphrase.length < 1) {
    throw new Error('ERR_EMPTY_BUNDLE_PASSWORD: Passphrase is required for encryption.');
  }
  const salt = crypto.randomBytes(SALT_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const key = crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([MAGIC_HEADER, salt, iv, authTag, encrypted]);
}

/**
 * Checks whether a buffer begins with the 11-byte QPMS_ENC_V1 header.
 */
export function isEncryptedBundleBuffer(buffer: Buffer): boolean {
  if (buffer.length < HEADER_TOTAL_BYTES) return false;
  return buffer.subarray(0, MAGIC_HEADER.length).equals(MAGIC_HEADER);
}

/**
 * Decrypts and authenticates a QPMS_ENC_V1 buffer.
 * Throws ERR_WRONG_BUNDLE_PASSWORD if passphrase is wrong or payload was tampered with (AC-23).
 */
export function decryptBundlePayload(envelopeBuffer: Buffer, passphrase: string): Buffer {
  if (!isEncryptedBundleBuffer(envelopeBuffer)) {
    throw new Error('ERR_INVALID_BUNDLE_ENVELOPE: Missing QPMS_ENC_V1 magic header.');
  }

  let offset = MAGIC_HEADER.length;
  const salt = envelopeBuffer.subarray(offset, offset + SALT_BYTES);
  offset += SALT_BYTES;

  const iv = envelopeBuffer.subarray(offset, offset + IV_BYTES);
  offset += IV_BYTES;

  const authTag = envelopeBuffer.subarray(offset, offset + AUTH_TAG_BYTES);
  offset += AUTH_TAG_BYTES;

  const ciphertext = envelopeBuffer.subarray(offset);

  try {
    const key = crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error(
      'ERR_WRONG_BUNDLE_PASSWORD: Invalid passphrase or corrupted/tampered encrypted archive (AC-23).'
    );
  }
}
