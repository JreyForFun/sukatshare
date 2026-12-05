import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-redirect';

describe('safeNextPath', () => {
  it('keeps relative paths', () => {
    expect(safeNextPath('/me/measure')).toBe('/me/measure');
    expect(safeNextPath('/hub?tab=intake')).toBe('/hub?tab=intake');
  });

  it('rejects absolute, protocol-relative and odd values', () => {
    for (const v of [
      'https://evil.test',
      '//evil.test',
      '/\\evil.test',
      'me',
      '',
      null,
      3,
      '/a\nb',
    ]) {
      expect(safeNextPath(v)).toBe('/me');
    }
    expect(safeNextPath('/'.padEnd(600, 'a'))).toBe('/me');
  });

  it('uses the given fallback', () => {
    expect(safeNextPath(undefined, '/')).toBe('/');
  });
});
