import { describe, expect, it } from 'vitest';
import { maskTop, pixelHeight, rowWidth } from './mask';
import { MeasureError } from './types';
import { frontLandmarks, frontMask, makeMask } from './fixtures/synthetic';

describe('maskTop', () => {
  it('finds the first row containing body pixels', () => {
    expect(maskTop(frontMask())).toBe(20);
  });

  it('returns -1 for an empty mask', () => {
    expect(maskTop(makeMask(10, 10, () => false))).toBe(-1);
  });

  it('respects the threshold', () => {
    // 3-px rows: row 0 is below threshold, row 1 has a full 3-px run at >= 0.5
    const m = { width: 3, height: 2, data: new Float32Array([0.4, 0.4, 0.4, 0.6, 0.5, 0.9]) };
    expect(maskTop(m)).toBe(1);
  });
});

describe('pixelHeight', () => {
  it('measures from the top mask row to the heels', () => {
    expect(pixelHeight(frontMask(), frontLandmarks())).toBe(360);
  });

  it('throws no_body for an empty mask', () => {
    expect(() =>
      pixelHeight(
        makeMask(200, 400, () => false),
        frontLandmarks(),
      ),
    ).toThrow(MeasureError);
  });

  it('throws no_body when the heels are above the mask top', () => {
    const lms = frontLandmarks().map((l, i) => (i === 29 || i === 30 ? { ...l, y: 0.01 } : l));
    try {
      pixelHeight(frontMask(), lms);
      expect.unreachable();
    } catch (e) {
      expect((e as MeasureError).code).toBe('no_body');
    }
  });
});

describe('rowWidth', () => {
  it('returns the contiguous run through the center (arms excluded)', () => {
    const m = frontMask();
    expect(rowWidth(m, 116, 100)).toEqual({ left: 70, right: 129, width: 60 });
    expect(rowWidth(m, 160, 100).width).toBe(48);
  });

  it('returns 0 when the center pixel is background', () => {
    expect(rowWidth(frontMask(), 300, 100).width).toBe(0); // gap between legs
  });

  it('returns 0 for rows or centers outside the image', () => {
    const m = frontMask();
    expect(rowWidth(m, -1, 100).width).toBe(0);
    expect(rowWidth(m, 400, 100).width).toBe(0);
    expect(rowWidth(m, 116, 500).width).toBe(0);
  });

  it('handles a run that touches the image edges', () => {
    const m = makeMask(10, 1, () => true);
    expect(rowWidth(m, 0, 5)).toEqual({ left: 0, right: 9, width: 10 });
  });
});
