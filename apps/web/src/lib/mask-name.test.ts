import { describe, expect, it } from 'vitest';
import { maskName } from './mask-name';

describe('maskName', () => {
  it('keeps the first name and the last initial', () => {
    expect(maskName('Sam Seeker')).toBe('Sam S.');
    expect(maskName('  Maria  Clara  de la Cruz ')).toBe('Maria C.');
  });

  it('keeps a single name and handles empty input', () => {
    expect(maskName('Juan')).toBe('Juan');
    expect(maskName('   ')).toBeNull();
    expect(maskName(null)).toBeNull();
  });

  it('uses the first letter of non-latin and lowercase surnames', () => {
    expect(maskName('ana ñino')).toBe('ana Ñ.');
  });
});
