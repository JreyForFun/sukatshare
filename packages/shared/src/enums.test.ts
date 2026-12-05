import { describe, expect, it } from 'vitest';
import { CATEGORIES, categoryGroup, ROLES, isMinorAgeBand, PICKUP_CODE_ALPHABET } from './enums';

describe('enums', () => {
  it('groups categories into tops, outer and bottoms', () => {
    expect(categoryGroup('polo')).toBe('top');
    expect(categoryGroup('tshirt')).toBe('top');
    expect(categoryGroup('blazer')).toBe('outer');
    expect(categoryGroup('pants')).toBe('bottom');
    expect(categoryGroup('skirt')).toBe('bottom');
    expect(CATEGORIES).toHaveLength(7);
  });

  it('lists all roles', () => {
    expect(ROLES).toEqual(['seeker', 'donor', 'hub_staff', 'admin']);
  });

  it('flags minor age bands', () => {
    expect(isMinorAgeBand('under_13')).toBe(true);
    expect(isMinorAgeBand('13_17')).toBe(true);
    expect(isMinorAgeBand('18_24')).toBe(false);
    expect(isMinorAgeBand('25_plus')).toBe(false);
  });

  it('uses a pickup code alphabet without ambiguous characters', () => {
    for (const ch of ['0', 'O', '1', 'I', 'L']) {
      expect(PICKUP_CODE_ALPHABET).not.toContain(ch);
    }
    expect(new Set(PICKUP_CODE_ALPHABET).size).toBe(PICKUP_CODE_ALPHABET.length);
  });
});
