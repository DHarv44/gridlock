// Account keys, logins and recovery codes (docs/ACCOUNTS-DB.md "Getting an account back"). Keys are
// random 256-bit secrets kept as sha256 (fast to look up, a leaked table opens nothing). A recovery
// code is shown to the player once and kept only as a salted scrypt hash.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';

/** A new account key: 32 random bytes, as hex (the browser keeps it). */
export const newKey = (): string => randomBytes(32).toString('hex');

/** What the store keeps of a key. */
export const hashOf = (secret: string): Buffer => createHash('sha256').update(secret).digest();

/** A key as it arrives (a header): 64 hex digits, or nothing. */
export const cleanKey = (raw: unknown): string => (typeof raw === 'string' && /^[0-9a-f]{64}$/.test(raw) ? raw : '');

/** A new account's id. */
export const newAccountId = (): string => randomUUID();

/** Letters and digits nobody mixes up when copying by hand (no 0/O, 1/I/L, U). */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const pick = (n: number): string => {
  let out = '';
  // Rejection sampling keeps every letter equally likely (256 isn't a multiple of 30).
  while (out.length < n) for (const b of randomBytes(n * 2)) if (b < 240 && out.length < n) out += ALPHABET[b % 30];
  return out;
};

/** An account's login, the "username" its recovery code is saved under: not a secret. */
export const newLogin = (): string => `GL-${pick(4)}-${pick(4)}`;
export const cleanLogin = (raw: unknown): string => {
  const s = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^GL[A-Z0-9]{8}$/.test(s) ? `GL-${s.slice(2, 6)}-${s.slice(6)}` : '';
};

/** A recovery code: 24 letters in four groups (about 117 bits). */
export const newRecoveryCode = (): string => [pick(6), pick(6), pick(6), pick(6)].join('-');
/** A code as typed or pasted: its letters, upper case, without dashes or spaces. */
export const cleanRecoveryCode = (raw: unknown): string => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 64);

const scryptHash = (secret: string, salt: Buffer) => new Promise<Buffer>((done, fail) =>
  scrypt(secret, salt, 32, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? fail(err) : done(key))));

/** What the store keeps of a recovery code: `scrypt$salt$hash` (base64). */
export async function hashRecovery(code: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await scryptHash(cleanRecoveryCode(code), salt)).toString('base64')}`;
}

/** Whether a typed code matches what the store keeps. */
export async function recoveryMatches(code: string, stored: string | null | undefined): Promise<boolean> {
  const [kind, salt, hash] = String(stored ?? '').split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const want = Buffer.from(hash, 'base64'), got = await scryptHash(cleanRecoveryCode(code), Buffer.from(salt, 'base64'));
  return want.length === got.length && timingSafeEqual(want, got);
}
