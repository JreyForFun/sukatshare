import { describe, expect, it } from 'vitest';
import { PICKUP_CODE_ALPHABET, PICKUP_CODE_LENGTH } from '@sukatshare/shared';
import { deriveCode, hashCode, normalizeCode, sameHash } from './pickup-code-core';

const SECRET = 'test-secret-test-secret-test-secret!';
const ID = '6f1c2b1e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';

describe('pickup codes', () => {
  it('derives a stable 6-character code from the unambiguous alphabet', () => {
    const code = deriveCode(SECRET, ID);
    expect(code).toHaveLength(PICKUP_CODE_LENGTH);
    for (const ch of code) expect(PICKUP_CODE_ALPHABET).toContain(ch);
    expect(deriveCode(SECRET, ID)).toBe(code);
  });

  it('depends on both the secret and the reservation id', () => {
    const codes = new Set(
      Array.from({ length: 200 }, (_, i) =>
        deriveCode(SECRET, `${ID.slice(0, -3)}${String(i).padStart(3, '0')}`),
      ),
    );
    expect(codes.size).toBeGreaterThan(195);
    expect(deriveCode('another-secret-another-secret-12345', ID)).not.toBe(deriveCode(SECRET, ID));
  });

  it('normalizes what staff type and rejects malformed codes', () => {
    expect(normalizeCode(' ab3-k7m ')).toBe('AB3K7M');
    expect(normalizeCode('AB3K7')).toBeNull();
    expect(normalizeCode('AB3K7O')).toBeNull(); // O is ambiguous, never issued
    expect(normalizeCode('AB3K7M9')).toBeNull();
  });

  it('hashes codes with the secret and compares hashes in constant time', () => {
    const h = hashCode(SECRET, 'AB3K7M');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(hashCode(SECRET, 'AB3K7M')).toBe(h);
    expect(hashCode('another-secret-another-secret-12345', 'AB3K7M')).not.toBe(h);
    expect(sameHash(h, hashCode(SECRET, 'AB3K7M'))).toBe(true);
    expect(sameHash(h, hashCode(SECRET, 'AB3K7N'))).toBe(false);
    expect(sameHash(h, 'abcd')).toBe(false);
    expect(sameHash('', '')).toBe(false);
  });
});
