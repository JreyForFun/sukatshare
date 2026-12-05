/**
 * Fit rules v1. Starting values, to be calibrated from fit feedback.
 * Ease = garment minus body (cm). Tolerances are in cm beyond the ease range.
 */
export const RULES_VERSION = 'v1';

export type ScoredDim = 'chest' | 'shoulder' | 'sleeve' | 'waist' | 'hip' | 'inseam';
export type DimKind = 'circumference' | 'length';

export interface DimRule {
  readonly easeMin: number;
  readonly easeMax: number;
  readonly looseTol: number;
  readonly tightTol: number;
  readonly weight: number;
  readonly critical: boolean;
  readonly kind: DimKind;
}

const rule = (r: DimRule): Readonly<DimRule> => Object.freeze(r);

export const FIT_RULES = Object.freeze({
  chest_top: rule({
    easeMin: 6,
    easeMax: 16,
    looseTol: 8,
    tightTol: 2,
    weight: 3,
    critical: true,
    kind: 'circumference',
  }),
  chest_blazer: rule({
    easeMin: 8,
    easeMax: 18,
    looseTol: 8,
    tightTol: 2,
    weight: 3,
    critical: true,
    kind: 'circumference',
  }),
  shoulder: rule({
    easeMin: -1,
    easeMax: 3,
    looseTol: 4,
    tightTol: 2,
    weight: 2,
    critical: false,
    kind: 'length',
  }),
  sleeve: rule({
    easeMin: -2,
    easeMax: 3,
    looseTol: 4,
    tightTol: 2,
    weight: 1,
    critical: false,
    kind: 'length',
  }),
  waist: rule({
    easeMin: 0,
    easeMax: 4,
    looseTol: 6,
    tightTol: 2,
    weight: 3,
    critical: true,
    kind: 'circumference',
  }),
  hip: rule({
    easeMin: 2,
    easeMax: 10,
    looseTol: 8,
    tightTol: 2,
    weight: 2,
    critical: true,
    kind: 'circumference',
  }),
  inseam: rule({
    easeMin: -3,
    easeMax: 4,
    looseTol: 6,
    tightTol: 2,
    weight: 1.5,
    critical: false,
    kind: 'length',
  }),
  roomToGrow: Object.freeze({ circumference: 4, length: 2 }),
  labels: Object.freeze({ great: 0.85, good: 0.7, might: 0.5 }),
});
