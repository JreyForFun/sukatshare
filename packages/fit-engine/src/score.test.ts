import { describe, expect, it } from 'vitest';
import type { BodyMeasurements } from '@sukatshare/shared';
import { scoreItem, labelFor, type FitItem } from './score';
import { RULES_VERSION, FIT_RULES } from './rules/fit-rules.v1';

const body: BodyMeasurements = {
  height: 165,
  chest: 88,
  waist: 74,
  hip: 92,
  shoulder: 40,
  arm: 56,
  inseam: 74,
};

/** A polo whose chest/shoulder sit in the middle of the target ranges. */
const polo = (
  over: FitItem['measurements'] = {},
  sleeve: FitItem['sleeve'] = 'short',
): FitItem => ({
  category: 'polo',
  sleeve,
  measurements: { chest_flat: 49, shoulder: 41, body_length: 68, ...over },
});

const pants = (over: FitItem['measurements'] = {}): FitItem => ({
  category: 'pants',
  sleeve: 'none',
  measurements: { waist_flat: 38, hip_flat: 49, inseam: 74, ...over },
});

describe('rules config', () => {
  it('is versioned', () => {
    expect(RULES_VERSION).toBe('v1');
    expect(FIT_RULES.chest_top.critical).toBe(true);
    expect(FIT_RULES.labels).toEqual({ great: 0.85, good: 0.7, might: 0.5 });
  });
});

describe('scoreItem: in range', () => {
  it('scores 1 and labels great when every dim is in range', () => {
    // chest garment 98 = body 88 + 10 (range +6..+16); shoulder 41 = +1 (range -1..+3)
    const r = scoreItem(body, polo());
    expect(r.excluded).toBe(false);
    expect(r.score).toBe(1);
    expect(r.label).toBe('great');
    expect(r.dims.map((d) => d.dim)).toEqual(['chest', 'shoulder']);
    expect(r.dims.every((d) => d.state === 'fits')).toBe(true);
    expect(r.dims[0]).toMatchObject({ garment: 98, body: 88, ease: 10, range: [94, 104] });
  });

  it('treats range edges as inside', () => {
    expect(scoreItem(body, polo({ chest_flat: 47 })).dims[0]!.state).toBe('fits'); // +6
    expect(scoreItem(body, polo({ chest_flat: 52 })).dims[0]!.state).toBe('fits'); // +16
  });
});

describe('scoreItem: loose', () => {
  it('decays linearly over the loose tolerance', () => {
    // chest +20 -> 4 above max (+16), looseTol 8 -> 0.5
    const r = scoreItem(body, polo({ chest_flat: 54 }));
    const chest = r.dims[0]!;
    expect(chest.state).toBe('loose');
    expect(chest.delta).toBe(4);
    expect(chest.score).toBeCloseTo(0.5, 10);
    // overall: (0.5*3 + 1*2) / 5 = 0.7
    expect(r.score).toBeCloseTo(0.7, 10);
    expect(r.label).toBe('good');
    expect(chest.messageKey).toBe('fit.chest.loose');
  });

  it('floors the dim score at 0 but does not exclude when too big', () => {
    const r = scoreItem(body, polo({ chest_flat: 70 }));
    expect(r.dims[0]!.score).toBe(0);
    expect(r.excluded).toBe(false);
  });
});

describe('scoreItem: tight', () => {
  it('decays steeply below the range', () => {
    // chest +5 -> 1 below min (+6), tightTol 2 -> 0.5
    const r = scoreItem(body, polo({ chest_flat: 46.5 }));
    expect(r.dims[0]).toMatchObject({ state: 'tight', delta: 1 });
    expect(r.dims[0]!.score).toBeCloseTo(0.5, 10);
    expect(r.dims[0]!.messageKey).toBe('fit.chest.tight');
  });

  it('excludes the item when a critical dim is tighter than its tolerance', () => {
    // chest +3 -> 3 below min, tightTol 2 -> excluded
    const r = scoreItem(body, polo({ chest_flat: 45.5 }));
    expect(r.excluded).toBe(true);
    expect(r.score).toBe(0);
    expect(r.label).toBe('hidden');
  });

  it('does not exclude when a non-critical dim is very tight', () => {
    // shoulder 34 -> -6 (range -1..+3), 5 below, tight tol 2 -> score 0 but not excluded
    const r = scoreItem(body, polo({ shoulder: 34 }));
    expect(r.excluded).toBe(false);
    expect(r.dims[1]!.score).toBe(0);
  });

  it('excludes pants with a too-small waist', () => {
    // waist 2*35=70 vs 74 -> -4, range 0..+4, 4 below > tightTol 2
    expect(scoreItem(body, pants({ waist_flat: 35 })).excluded).toBe(true);
  });
});

describe('scoreItem: uncertainty', () => {
  it('widens tolerances so a borderline item is no longer excluded', () => {
    const item = polo({ chest_flat: 45.5 }); // 3 cm below min
    expect(scoreItem(body, item).excluded).toBe(true);
    const r = scoreItem(body, item, { uncertainty: { chest: 3 } });
    expect(r.excluded).toBe(false);
    // tol 2 + 3 = 5 -> 1 - 3/5 = 0.4
    expect(r.dims[0]!.score).toBeCloseTo(0.4, 10);
  });

  it('widens the loose tolerance too', () => {
    const r = scoreItem(body, polo({ chest_flat: 54 }), { uncertainty: { chest: 2 } });
    // 4 above, tol 8 + 2 = 10 -> 0.6
    expect(r.dims[0]!.score).toBeCloseTo(0.6, 10);
  });

  it('ignores negative uncertainty', () => {
    const r = scoreItem(body, polo({ chest_flat: 54 }), { uncertainty: { chest: -5 } });
    expect(r.dims[0]!.score).toBeCloseTo(0.5, 10);
  });
});

describe('scoreItem: room to grow', () => {
  it('shifts circumference ranges up 4 cm and length ranges up 2 cm', () => {
    const r = scoreItem(body, polo(), { roomToGrow: true });
    expect(r.dims[0]!.range).toEqual([98, 108]); // 88 + 6 + 4 .. 88 + 16 + 4
    expect(r.dims[1]!.range).toEqual([41, 45]); // 40 - 1 + 2 .. 40 + 3 + 2
    expect(r.tips).toContain('room_to_grow');
  });

  it('turns a snug item into a tight one', () => {
    const snug = polo({ chest_flat: 47.5 }); // +7, fits normally
    expect(scoreItem(body, snug).dims[0]!.state).toBe('fits');
    expect(scoreItem(body, snug, { roomToGrow: true }).dims[0]!.state).toBe('tight');
  });

  it('lets a slightly big item fit', () => {
    const big = polo({ chest_flat: 53.5 }); // +19, loose normally
    expect(scoreItem(body, big).dims[0]!.state).toBe('loose');
    expect(scoreItem(body, big, { roomToGrow: true }).dims[0]!.state).toBe('fits');
  });
});

describe('scoreItem: sleeves', () => {
  it('scores sleeve length only for long sleeves', () => {
    const short = scoreItem(body, polo({ sleeve: 20 }, 'short'));
    expect(short.dims.map((d) => d.dim)).not.toContain('sleeve');

    const long = scoreItem(body, polo({ sleeve: 57 }, 'long'));
    expect(long.dims.map((d) => d.dim)).toContain('sleeve');
    expect(long.dims.find((d) => d.dim === 'sleeve')!.state).toBe('fits');
  });

  it('suggests rolling long sleeves that are too long', () => {
    const r = scoreItem(body, polo({ sleeve: 62 }, 'long')); // +6, max +3
    expect(r.dims.find((d) => d.dim === 'sleeve')!.state).toBe('loose');
    expect(r.tips).toContain('roll_sleeves');
  });

  it('skips a long-sleeve dim when the garment has no sleeve measurement', () => {
    const r = scoreItem(body, polo({}, 'long'));
    expect(r.dims.map((d) => d.dim)).toEqual(['chest', 'shoulder']);
  });
});

describe('scoreItem: categories', () => {
  it('uses the wider blazer chest ease', () => {
    // blazer chest +7: inside tops (+6..+16) but below blazer min (+8)
    const blazer: FitItem = {
      category: 'blazer',
      sleeve: 'long',
      measurements: { chest_flat: 47.5, shoulder: 41, sleeve: 57, body_length: 70 },
    };
    const r = scoreItem(body, blazer);
    expect(r.dims[0]).toMatchObject({ dim: 'chest', state: 'tight', range: [96, 106] });
  });

  it('scores pants on waist, hip and inseam', () => {
    const r = scoreItem(body, pants());
    expect(r.dims.map((d) => d.dim)).toEqual(['waist', 'hip', 'inseam']);
    expect(r.label).toBe('great');
  });

  it('suggests hemming pants that are too long and a belt for a loose waist', () => {
    const r = scoreItem(body, pants({ inseam: 80, waist_flat: 40 }));
    expect(r.tips).toEqual(expect.arrayContaining(['hem_pants', 'use_belt']));
  });

  it('scores skirts on waist and hip only', () => {
    const r = scoreItem(body, {
      category: 'skirt',
      sleeve: 'none',
      measurements: { waist_flat: 38, hip_flat: 49, length: 55 },
    });
    expect(r.dims.map((d) => d.dim)).toEqual(['waist', 'hip']);
  });

  it('rounds delta and ease to one decimal', () => {
    const r = scoreItem(body, polo({ chest_flat: 54.13 }));
    expect(r.dims[0]!.ease).toBe(20.3);
    expect(r.dims[0]!.delta).toBe(4.3);
  });
});

describe('labelFor', () => {
  it('applies the thresholds', () => {
    expect(labelFor(0.85)).toBe('great');
    expect(labelFor(0.8499)).toBe('good');
    expect(labelFor(0.7)).toBe('good');
    expect(labelFor(0.69)).toBe('might');
    expect(labelFor(0.5)).toBe('might');
    expect(labelFor(0.49)).toBe('hidden');
  });
});

describe('scoreItem: robustness', () => {
  it('excludes an item missing a critical dim', () => {
    const r = scoreItem(body, {
      category: 'polo',
      sleeve: 'short',
      measurements: { shoulder: 41 },
    });
    expect(r).toMatchObject({ excluded: true, label: 'hidden', score: 0 });
    expect(scoreItem(body, pants({ hip_flat: undefined })).excluded).toBe(true);
  });

  it('skips a missing non-critical dim', () => {
    const r = scoreItem(body, polo({ shoulder: undefined }));
    expect(r.dims.map((d) => d.dim)).toEqual(['chest']);
    expect(r.label).toBe('great');
  });

  it('treats non-finite garment values as missing (fails closed for critical dims)', () => {
    expect(scoreItem(body, polo({ chest_flat: Number.NaN })).excluded).toBe(true);
    expect(scoreItem(body, polo({ chest_flat: Number.POSITIVE_INFINITY })).excluded).toBe(true);
    expect(scoreItem(body, polo({ shoulder: Number.NaN })).dims.map((d) => d.dim)).toEqual([
      'chest',
    ]);
  });

  it('treats non-finite uncertainty as zero', () => {
    const r = scoreItem(body, polo({ chest_flat: 54 }), { uncertainty: { chest: Number.NaN } });
    expect(r.dims[0]!.score).toBeCloseTo(0.5, 10);
    expect(Number.isFinite(r.score)).toBe(true);
  });

  it('treats decimal values on the range edge as inside', () => {
    // 2 * 46.95 = 93.9 vs body 87.9 + 6 = 93.9 (float noise must not make it tight)
    const r = scoreItem({ ...body, chest: 87.9 }, polo({ chest_flat: 46.95 }));
    expect(r.dims[0]!.state).toBe('fits');
    expect(r.dims[0]!.score).toBe(1);
  });

  it('does not exclude at exactly the tight tolerance', () => {
    // chest +4 -> exactly 2 below min (+6) = tightTol
    const r = scoreItem(body, polo({ chest_flat: 46 }));
    expect(r.excluded).toBe(false);
    expect(r.dims[0]!.score).toBe(0);
  });
});

describe('scoreItem: more dims and categories', () => {
  it('uses arm uncertainty for sleeves', () => {
    const item = polo({ sleeve: 51 }, 'long'); // -5 vs range -2..+3 -> 3 below, tol 2 -> 0
    expect(scoreItem(body, item).dims[2]!.score).toBe(0);
    const r = scoreItem(body, item, { uncertainty: { arm: 4 } }); // tol 6 -> 0.5
    expect(r.dims[2]).toMatchObject({ dim: 'sleeve', state: 'tight' });
    expect(r.dims[2]!.score).toBeCloseTo(0.5, 10);
  });

  it('excludes on a too-small hip and widens with hip uncertainty', () => {
    // hip 2*45 = 90 vs 92 -> -2, range +2..+10 -> 4 below
    expect(scoreItem(body, pants({ hip_flat: 45 })).excluded).toBe(true);
    expect(scoreItem(body, pants({ hip_flat: 45 }), { uncertainty: { hip: 3 } }).excluded).toBe(
      false,
    );
  });

  it('weights inseam at 1.5 in the overall mean', () => {
    // inseam 84 -> +10, max +4 -> 6 above, looseTol 6 -> 0
    const r = scoreItem(body, pants({ inseam: 84 }));
    // (1*3 + 1*2 + 0*1.5) / 6.5
    expect(r.score).toBeCloseTo(5 / 6.5, 10);
  });

  it('scores t-shirts, blouses and dress shirts like tops', () => {
    for (const category of ['tshirt', 'blouse', 'dress_shirt'] as const) {
      const r = scoreItem(body, { ...polo(), category });
      expect(r.dims.map((d) => d.dim)).toEqual(['chest', 'shoulder']);
    }
  });

  it('combines room to grow with uncertainty', () => {
    // chest +7 with grow -> range +10..+20, 3 below; tol 2 + u 2 = 4 -> 0.25, not excluded
    const r = scoreItem(body, polo({ chest_flat: 47.5 }), {
      roomToGrow: true,
      uncertainty: { chest: 2 },
    });
    expect(r.excluded).toBe(false);
    expect(r.dims[0]!.score).toBeCloseTo(0.25, 10);
  });
});
