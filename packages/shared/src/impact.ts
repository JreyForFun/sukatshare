import { CATEGORIES, type Category } from './enums';

export interface ImpactSetting {
  readonly avgWeightKg: number;
  readonly avgNewPricePhp: number;
}

/**
 * Starting estimates per garment (labelled as estimates everywhere; admins can edit them).
 * Weights are typical folded-garment weights; prices are typical new retail in the Philippines.
 */
export const DEFAULT_IMPACT_SETTINGS: Readonly<Record<Category, ImpactSetting>> = {
  polo: { avgWeightKg: 0.25, avgNewPricePhp: 350 },
  blouse: { avgWeightKg: 0.2, avgNewPricePhp: 300 },
  dress_shirt: { avgWeightKg: 0.25, avgNewPricePhp: 450 },
  tshirt: { avgWeightKg: 0.18, avgNewPricePhp: 200 },
  pants: { avgWeightKg: 0.5, avgNewPricePhp: 500 },
  skirt: { avgWeightKg: 0.35, avgNewPricePhp: 400 },
  blazer: { avgWeightKg: 0.8, avgNewPricePhp: 1200 },
};

export interface ImpactCounts {
  readonly collectedByCategory: Readonly<Partial<Record<Category, number>>>;
  readonly reservationsCreated: number;
  readonly reservationsCollected: number;
  readonly feedbackTotal: number;
  readonly feedbackFits: number;
}

export interface ImpactSummary {
  readonly itemsReused: number;
  /** Estimate: collected items x average weight per category. */
  readonly kgDiverted: number;
  /** Estimate: collected items x average new price per category. */
  readonly phpSaved: number;
  /** Share of feedback answers that said "fits" (null with no feedback). */
  readonly fitSuccessRate: number | null;
  /** Collected / created reservations (null with no reservations). */
  readonly conversionRate: number | null;
}

const ratio = (n: number, d: number): number | null => (d > 0 ? n / d : null);
const round = (n: number, places: number): number => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** Pure: turns raw counts plus per-category estimates into headline numbers. */
export function summarizeImpact(
  counts: ImpactCounts,
  settings: Readonly<Record<Category, ImpactSetting>> = DEFAULT_IMPACT_SETTINGS,
): ImpactSummary {
  let items = 0;
  let kg = 0;
  let php = 0;
  for (const c of CATEGORIES) {
    const n = Math.max(0, counts.collectedByCategory[c] ?? 0);
    items += n;
    kg += n * settings[c].avgWeightKg;
    php += n * settings[c].avgNewPricePhp;
  }
  return {
    itemsReused: items,
    kgDiverted: round(kg, 1),
    phpSaved: Math.round(php),
    fitSuccessRate: ratio(counts.feedbackFits, counts.feedbackTotal),
    conversionRate: ratio(counts.reservationsCollected, counts.reservationsCreated),
  };
}
