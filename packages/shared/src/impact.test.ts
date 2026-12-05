import { describe, expect, it } from 'vitest';
import { DEFAULT_IMPACT_SETTINGS, summarizeImpact } from './impact';
import { CATEGORIES } from './enums';

const empty = {
  collectedByCategory: {},
  reservationsCreated: 0,
  reservationsCollected: 0,
  feedbackTotal: 0,
  feedbackFits: 0,
};

describe('summarizeImpact', () => {
  it('has a positive default estimate for every category', () => {
    for (const c of CATEGORIES) {
      expect(DEFAULT_IMPACT_SETTINGS[c].avgWeightKg).toBeGreaterThan(0);
      expect(DEFAULT_IMPACT_SETTINGS[c].avgNewPricePhp).toBeGreaterThanOrEqual(0);
    }
  });

  it('returns zeros and null rates with no data', () => {
    expect(summarizeImpact(empty)).toEqual({
      itemsReused: 0,
      kgDiverted: 0,
      phpSaved: 0,
      fitSuccessRate: null,
      conversionRate: null,
    });
  });

  it('weights collected items by category estimates and computes rates', () => {
    const s = summarizeImpact({
      collectedByCategory: { polo: 4, pants: 2, blazer: 1 },
      reservationsCreated: 10,
      reservationsCollected: 7,
      feedbackTotal: 5,
      feedbackFits: 4,
    });
    expect(s.itemsReused).toBe(7);
    expect(s.kgDiverted).toBe(2.8); // 4*0.25 + 2*0.5 + 0.8
    expect(s.phpSaved).toBe(3600); // 4*350 + 2*500 + 1200
    expect(s.fitSuccessRate).toBe(0.8);
    expect(s.conversionRate).toBe(0.7);
  });

  it('uses admin-edited settings and ignores negative counts', () => {
    const settings = { ...DEFAULT_IMPACT_SETTINGS, polo: { avgWeightKg: 1, avgNewPricePhp: 100 } };
    const s = summarizeImpact({ ...empty, collectedByCategory: { polo: 3, skirt: -2 } }, settings);
    expect(s).toMatchObject({ itemsReused: 3, kgDiverted: 3, phpSaved: 300 });
  });
});
