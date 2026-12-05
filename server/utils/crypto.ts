import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_KEYLEN = 64;

/**
 * Menghasilkan salt acak 16-byte dalam format hex.
 */
export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Melakukan hashing password menggunakan algoritma KDF `scrypt` (NFR-01 Keamanan).
 */
export async function hashPassword(
  password: string,
  salt: string
): Promise<string> {
  const derivedKey = (await scryptAsync(
    password,
    salt,
    SCRYPT_KEYLEN
  )) as Buffer;
  return derivedKey.toString('hex');
}

/**
 * Membandingkan password kandidat terhadap hash tersimpan secara constant-time
 * untuk mencegah serangan timing side-channel.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string
): Promise<boolean> {
  const candidateHash = await hashPassword(password, storedSalt);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Menghasilkan token sesi acak kriptografis 32-byte (64 karakter hex).
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Menghasilkan hash SHA-256 satu arah dari token sesi sebelum disimpan di tabel `sessions`.
 * Dengan demikian, token mentah hanya berada di HTTP-Only Cookie milik klien.
 */
export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Menghasilkan ID berprefiks unik untuk entitas database.
 */
export function generateEntityId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
