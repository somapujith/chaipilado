// Password hashing (scrypt), random tokens, sha256 and constant-time compare.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEYLEN = 64;
const PARAMS = { N: 16384, r: 8, p: 1 };

export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

/** Constant-time string compare (safe for different lengths). */
export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Format: s1$<salt b64>$<hash b64> */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, PARAMS);
  return `s1$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [tag, saltB64, hashB64] = String(stored || '').split('$');
  if (tag !== 's1' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const key = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, PARAMS);
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

// Verified against when the user does not exist, so unknown-user and wrong-password take the same time.
let dummy;
export function burnPasswordCheck(password) {
  dummy ??= hashPassword('dummy-password-for-timing');
  return dummy.then((h) => verifyPassword(password, h));
}
