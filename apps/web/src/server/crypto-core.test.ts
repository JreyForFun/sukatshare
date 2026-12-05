import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { open, seal, type Keyring } from './crypto-core';

const ring: Keyring = new Map([
  [1, randomBytes(32)],
  [2, randomBytes(32)],
]);

describe('measurement crypto (AES-256-GCM)', () => {
  it('round-trips with the same aad', () => {
    const s = seal('{"chest":84}', 'user-1', ring, 1);
    expect(s.iv).toHaveLength(12);
    expect(s.authTag).toHaveLength(16);
    expect(Buffer.from(s.ciphertext).toString('utf8')).not.toContain('chest');
    expect(open(s, 'user-1', ring)).toBe('{"chest":84}');
  });

  it('uses a fresh iv every time', () => {
    const a = seal('x', 'u', ring, 1);
    const b = seal('x', 'u', ring, 1);
    expect(Buffer.from(a.iv).equals(Buffer.from(b.iv))).toBe(false);
  });

  it('refuses to open for another user (aad mismatch)', () => {
    const s = seal('secret', 'user-1', ring, 1);
    expect(() => open(s, 'user-2', ring)).toThrow();
  });

  it('rejects a truncated auth tag or wrong iv length', () => {
    const s = seal('secret', 'u', ring, 1);
    expect(() => open({ ...s, authTag: Buffer.from(s.authTag).subarray(0, 4) }, 'u', ring)).toThrow(
      /auth tag/,
    );
    expect(() => open({ ...s, iv: Buffer.alloc(16) }, 'u', ring)).toThrow(/iv/);
  });

  it('detects tampering', () => {
    const s = seal('secret', 'u', ring, 1);
    const ct = Buffer.from(s.ciphertext);
    ct[0] = ct[0]! ^ 0xff;
    expect(() => open({ ...s, ciphertext: ct }, 'u', ring)).toThrow();
  });

  it('supports key versions and rejects unknown ones', () => {
    const s = seal('v2', 'u', ring, 2);
    expect(open(s, 'u', ring)).toBe('v2');
    expect(() => open({ ...s, keyVersion: 9 }, 'u', ring)).toThrow(/unknown key version/);
    expect(() => seal('x', 'u', ring, 9)).toThrow(/key version/);
  });
});
