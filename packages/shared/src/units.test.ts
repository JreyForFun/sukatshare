import { describe, expect, it } from 'vitest';
import { cmToIn, inToCm, roundTo, formatLength } from './units';

describe('units', () => {
  it('converts cm to inches', () => {
    expect(cmToIn(2.54)).toBeCloseTo(1, 10);
    expect(cmToIn(100)).toBeCloseTo(39.3701, 3);
  });

  it('converts inches to cm', () => {
    expect(inToCm(1)).toBeCloseTo(2.54, 10);
    expect(inToCm(cmToIn(87.3))).toBeCloseTo(87.3, 10);
  });

  it('rounds to a step', () => {
    expect(roundTo(12.34, 0.5)).toBe(12.5);
    expect(roundTo(12.2, 0.5)).toBe(12);
    expect(roundTo(12.34, 1)).toBe(12);
  });

  it('rejects a non-positive rounding step', () => {
    expect(() => roundTo(1, 0)).toThrow(RangeError);
  });

  it('formats lengths in the chosen unit', () => {
    expect(formatLength(100, 'cm')).toBe('100 cm');
    expect(formatLength(91.44, 'in')).toBe('36 in');
    expect(formatLength(87.26, 'cm')).toBe('87.5 cm');
  });
});
