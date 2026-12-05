import { createHmac, timingSafeEqual } from 'node:crypto';
import { PICKUP_CODE_ALPHABET, PICKUP_CODE_LENGTH } from '@sukatshare/shared';

const N = PICKUP_CODE_ALPHABET.length;
/** Largest multiple of N below 256: bytes at or above it are skipped (no modulo bias). */
const LIMIT = 256 - (256 % N);

/**
 * Derives the pickup code for a reservation from a server secret. The code is never
 * stored: the owner's page re-derives it, and the DB keeps only an HMAC of it.
 */
export function deriveCode(secret: string, reservationId: string): string {
  let out = '';
  for (let round = 0; out.length < PICKUP_CODE_LENGTH; round++) {
    const digest = createHmac('sha256', secret).update(`code:${round}:${reservationId}`).digest();
    for (const byte of digest) {
      if (byte >= LIMIT) continue;
      out += PICKUP_CODE_ALPHABET[byte % N];
      if (out.length === PICKUP_CODE_LENGTH) break;
    }
  }
  return out;
}

/** HMAC-SHA256 of a normalized code (hex), as stored in reservations.pickup_code_hash. */
export function hashCode(secret: string, code: string): string {
  return createHmac('sha256', secret).update(`hash:${code}`).digest('hex');
}

/** Uppercases and strips spaces/dashes. Returns null unless it is a well-formed code. */
export function normalizeCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== PICKUP_CODE_LENGTH) return null;
  for (const ch of code) if (!PICKUP_CODE_ALPHABET.includes(ch)) return null;
  return code;
}

/** Constant-time comparison of two hex hashes. */
export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
