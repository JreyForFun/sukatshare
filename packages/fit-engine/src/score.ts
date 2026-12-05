import type { BodyDim, BodyMeasurements, Category, GarmentDim, Sleeve } from '@sukatshare/shared';
import { FIT_RULES, type DimRule, type ScoredDim } from './rules/fit-rules.v1';

export type FitLabel = 'great' | 'good' | 'might' | 'hidden';
export type DimState = 'fits' | 'loose' | 'tight';
export type FitTip = 'room_to_grow' | 'roll_sleeves' | 'hem_pants' | 'use_belt';
/** i18n key; interpolate with `{cm}` = delta. */
export type FitMessageKey = `fit.${ScoredDim}.${DimState}`;

export interface FitItem {
  readonly category: Category;
  readonly sleeve: Sleeve;
  /** Flat garment measurements in cm (validated upstream by the shared zod schema). */
  readonly measurements: Readonly<Partial<Record<GarmentDim, number>>>;
}

export interface ScoreOptions {
  /** Shift targets up for growing children. */
  readonly roomToGrow?: boolean;
  /** Per body-dim measurement uncertainty (cm); widens tolerances. */
  readonly uncertainty?: Readonly<Partial<Record<BodyDim, number>>>;
}

export interface DimResult {
  readonly dim: ScoredDim;
  /** Garment value in body terms (circumferences = 2 x flat). */
  readonly garment: number;
  readonly body: number;
  /** garment - body, rounded to 0.1 cm. */
  readonly ease: number;
  /** Target garment range [min, max]. */
  readonly range: readonly [number, number];
  readonly state: DimState;
  /** cm outside the range (0 when it fits), rounded to 0.1. */
  readonly delta: number;
  readonly score: number;
  readonly weight: number;
  readonly critical: boolean;
  readonly messageKey: FitMessageKey;
}

export interface FitResult {
  readonly score: number;
  readonly label: FitLabel;
  readonly excluded: boolean;
  readonly dims: readonly DimResult[];
  readonly tips: readonly FitTip[];
}

interface DimSpec {
  readonly dim: ScoredDim;
  readonly rule: Readonly<DimRule>;
  readonly bodyDim: BodyDim;
  readonly garmentDim: GarmentDim;
  /** Circumferences are measured flat, so the garment value is doubled. */
  readonly doubled: boolean;
}

/** Values within this distance of a range edge count as on the edge (float noise). */
const EDGE_EPSILON = 1e-9;

const spec = (s: DimSpec): DimSpec => Object.freeze(s);
const SPECS = Object.freeze({
  chestTop: spec({
    dim: 'chest',
    rule: FIT_RULES.chest_top,
    bodyDim: 'chest',
    garmentDim: 'chest_flat',
    doubled: true,
  }),
  chestBlazer: spec({
    dim: 'chest',
    rule: FIT_RULES.chest_blazer,
    bodyDim: 'chest',
    garmentDim: 'chest_flat',
    doubled: true,
  }),
  shoulder: spec({
    dim: 'shoulder',
    rule: FIT_RULES.shoulder,
    bodyDim: 'shoulder',
    garmentDim: 'shoulder',
    doubled: false,
  }),
  sleeve: spec({
    dim: 'sleeve',
    rule: FIT_RULES.sleeve,
    bodyDim: 'arm',
    garmentDim: 'sleeve',
    doubled: false,
  }),
  waist: spec({
    dim: 'waist',
    rule: FIT_RULES.waist,
    bodyDim: 'waist',
    garmentDim: 'waist_flat',
    doubled: true,
  }),
  hip: spec({
    dim: 'hip',
    rule: FIT_RULES.hip,
    bodyDim: 'hip',
    garmentDim: 'hip_flat',
    doubled: true,
  }),
  inseam: spec({
    dim: 'inseam',
    rule: FIT_RULES.inseam,
    bodyDim: 'inseam',
    garmentDim: 'inseam',
    doubled: false,
  }),
});

function specsFor(item: FitItem): DimSpec[] {
  const sleeve = item.sleeve === 'long' ? [SPECS.sleeve] : [];
  switch (item.category) {
    case 'polo':
    case 'blouse':
    case 'dress_shirt':
    case 'tshirt':
      return [SPECS.chestTop, SPECS.shoulder, ...sleeve];
    case 'blazer':
      return [SPECS.chestBlazer, SPECS.shoulder, ...sleeve];
    case 'pants':
      return [SPECS.waist, SPECS.hip, SPECS.inseam];
    case 'skirt':
      return [SPECS.waist, SPECS.hip];
    default: {
      const exhaustive: never = item.category;
      return exhaustive;
    }
  }
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const finiteOrZero = (n: number | undefined): number =>
  n !== undefined && Number.isFinite(n) ? n : 0;

function garmentValue(s: DimSpec, item: FitItem): number | undefined {
  const raw = item.measurements[s.garmentDim];
  if (raw === undefined || !Number.isFinite(raw)) return undefined;
  return s.doubled ? raw * 2 : raw;
}

export function labelFor(score: number): FitLabel {
  const { great, good, might } = FIT_RULES.labels;
  if (score >= great) return 'great';
  if (score >= good) return 'good';
  if (score >= might) return 'might';
  return 'hidden';
}

interface DimOutcome {
  result: DimResult;
  excludes: boolean;
}

function scoreDim(s: DimSpec, garment: number, body: number, opts: ScoreOptions): DimOutcome {
  const { rule } = s;
  const grow = opts.roomToGrow ? FIT_RULES.roomToGrow[rule.kind] : 0;
  const u = Math.max(0, finiteOrZero(opts.uncertainty?.[s.bodyDim]));
  const min = body + rule.easeMin + grow;
  const max = body + rule.easeMax + grow;
  const below = min - garment;
  const above = garment - max;
  const tightTol = rule.tightTol + u;
  const looseTol = rule.looseTol + u;

  let state: DimState = 'fits';
  let delta = 0;
  let score = 1;
  if (below > EDGE_EPSILON) {
    state = 'tight';
    delta = below;
    score = Math.max(0, 1 - below / tightTol);
  } else if (above > EDGE_EPSILON) {
    state = 'loose';
    delta = above;
    score = Math.max(0, 1 - above / looseTol);
  }
  return {
    excludes: rule.critical && below > tightTol + EDGE_EPSILON,
    result: {
      dim: s.dim,
      garment,
      body,
      ease: round1(garment - body),
      range: [min, max],
      state,
      delta: round1(delta),
      score,
      weight: rule.weight,
      critical: rule.critical,
      messageKey: `fit.${s.dim}.${state}`,
    },
  };
}

function tipsFor(dims: readonly DimResult[], opts: ScoreOptions): FitTip[] {
  const loose = (d: ScoredDim) => dims.some((x) => x.dim === d && x.state === 'loose');
  const tips: FitTip[] = [];
  if (opts.roomToGrow) tips.push('room_to_grow');
  if (loose('sleeve')) tips.push('roll_sleeves');
  if (loose('inseam')) tips.push('hem_pants'); // inseam is only scored for pants
  if (loose('waist')) tips.push('use_belt');
  return tips;
}

const HIDDEN: FitResult = Object.freeze({
  score: 0,
  label: 'hidden',
  excluded: true,
  dims: Object.freeze([]),
  tips: Object.freeze([]),
});

/**
 * Scores one garment against a body. Pure and deterministic.
 * A missing or non-finite critical garment dim makes the item unscorable (excluded);
 * a missing non-critical dim is skipped.
 */
export function scoreItem(
  body: BodyMeasurements,
  item: FitItem,
  opts: ScoreOptions = {},
): FitResult {
  const outcomes: DimOutcome[] = [];
  for (const s of specsFor(item)) {
    const garment = garmentValue(s, item);
    if (garment === undefined) {
      if (s.rule.critical) return HIDDEN;
      continue;
    }
    outcomes.push(scoreDim(s, garment, body[s.bodyDim], opts));
  }
  const dims = outcomes.map((o) => o.result);
  const excluded = outcomes.some((o) => o.excludes);
  const totalWeight = dims.reduce((acc, d) => acc + d.weight, 0);
  const weighted = dims.reduce((acc, d) => acc + d.score * d.weight, 0);
  const score = excluded || totalWeight === 0 ? 0 : weighted / totalWeight;
  return {
    score,
    label: excluded ? 'hidden' : labelFor(score),
    excluded,
    dims,
    tips: tipsFor(dims, opts),
  };
}
