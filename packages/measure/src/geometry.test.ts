import { describe, expect, it } from 'vitest';
import { ramanujanPerimeter, polylineLength } from './geometry';

describe('ramanujanPerimeter', () => {
  it('equals 2*pi*r for a circle', () => {
    expect(ramanujanPerimeter(10, 10)).toBeCloseTo(2 * Math.PI * 10, 10);
  });

  it('is close to the exact ellipse perimeter (a=3, b=2 -> 15.8654)', () => {
    expect(ramanujanPerimeter(3, 2)).toBeCloseTo(15.8654, 3);
  });

  it('is symmetric and zero for a degenerate ellipse', () => {
    expect(ramanujanPerimeter(5, 2)).toBeCloseTo(ramanujanPerimeter(2, 5), 10);
    expect(ramanujanPerimeter(0, 0)).toBe(0);
  });

  it('rejects negative semi-axes', () => {
    expect(() => ramanujanPerimeter(-1, 2)).toThrow(RangeError);
  });
});

describe('polylineLength', () => {
  it('sums segment lengths', () => {
    expect(
      polylineLength([
        { x: 0, y: 0 },
        { x: 3, y: 4 },
        { x: 3, y: 10 },
      ]),
    ).toBe(11);
    expect(polylineLength([{ x: 1, y: 1 }])).toBe(0);
  });
});
