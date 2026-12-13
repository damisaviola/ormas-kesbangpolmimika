import crypto from 'crypto';

const SCRYPT_PREFIX = 'scrypt$';
const KEY_LENGTH = 64;

/**
 * Menghasilkan hash kata sandi aman menggunakan scrypt + salt acak 16-byte.
 * Format tersimpan: `scrypt$<saltHex>$<hashHex>`
 */
export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function isPasswordHashed(storedPassword: string): boolean {
  return typeof storedPassword === 'string' && storedPassword.startsWith(SCRYPT_PREFIX);
}

/**
 * Memverifikasi kata sandi input terhadap nilai tersimpan di database.
 * Mendukung hash `scrypt$` sekaligus akun lama (plaintext) dengan flag `needsRehash`
 * agar akun lama otomatis dimigrasikan ke hash aman saat login berikutnya.
 */
export function verifyPassword(
  plainPassword: string,
  storedPassword: string
): { valid: boolean; needsRehash: boolean } {
  if (!plainPassword || !storedPassword) {
    return { valid: false, needsRehash: false };
  }

  if (isPasswordHashed(storedPassword)) {
    const parts = storedPassword.split('$');
    if (parts.length !== 3) {
      return { valid: false, needsRehash: false };
    }
    const [, salt, storedHashHex] = parts;
    try {
      const derivedBuf = crypto.scryptSync(plainPassword, salt, KEY_LENGTH);
      const storedBuf = Buffer.from(storedHashHex, 'hex');
      if (derivedBuf.length !== storedBuf.length) {
        return { valid: false, needsRehash: false };
      }
      return {
        valid: crypto.timingSafeEqual(derivedBuf, storedBuf),
        needsRehash: false,
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Fallback kompatibilitas akun lama (plaintext) dengan perbandingan constant-time
  const inputBuf = Buffer.from(plainPassword, 'utf8');
  const storedBuf = Buffer.from(storedPassword, 'utf8');
  const valid =
    inputBuf.length === storedBuf.length && crypto.timingSafeEqual(inputBuf, storedBuf);
  return { valid, needsRehash: valid };
}
