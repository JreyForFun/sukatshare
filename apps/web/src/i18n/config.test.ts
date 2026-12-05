import { describe, expect, it } from 'vitest';
import { isLocale, resolveLocale } from './config';

describe('locale config', () => {
  it('accepts only supported locales', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fil')).toBe(true);
    expect(isLocale('../../etc/passwd')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it('falls back to English', () => {
    expect(resolveLocale('fil')).toBe('fil');
    expect(resolveLocale('de')).toBe('en');
    expect(resolveLocale(null)).toBe('en');
  });
});
