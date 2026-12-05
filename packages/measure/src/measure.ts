import { measurementPayloadSchema, type MeasurementPayload } from '@sukatshare/shared';
import {
  CLOTHING_CORRECTION,
  CROTCH_MIN_ROWS,
  DEFAULT_UNCERTAINTY,
  MASK_THRESHOLD,
  MAX_WIDTH_TO_SHOULDER_SPAN,
  ROWS,
} from './constants';
import { polylineLength, ramanujanPerimeter, type Point } from './geometry';
import { cleanMask, heelRow, maskTop, pixelHeight, rowWidth } from './mask';
import { LM, MeasureError, type Landmark, type Mask } from './types';

/** Row positions as fractions of body height from the top of the mask. */
export interface RowFractions {
  readonly chest: number;
  readonly waist: number;
  readonly hip: number;
}

export interface FrontMeasurement {
  readonly scaleCmPerPx: number;
  readonly chestWidthCm: number;
  readonly waistWidthCm: number;
  readonly hipWidthCm: number;
  readonly shoulderCm: number;
  readonly armCm: number;
  readonly inseamCm: number;
  readonly rows: RowFractions;
}

export interface SideMeasurement {
  readonly chestDepthCm: number;
  readonly waistDepthCm: number;
  readonly hipDepthCm: number;
}

interface Frame {
  readonly mask: Mask;
  readonly top: number;
  readonly height: number;
  readonly scale: number;
  readonly centerX: number;
}

function px(m: Mask, l: Landmark | undefined): Point {
  if (!l) throw new MeasureError('missing_landmark', 'landmark missing');
  return { x: l.x * m.width, y: l.y * m.height };
}

function frame(raw: Mask, lms: readonly Landmark[], heightCm: number): Frame {
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    throw new MeasureError('invalid_input', 'height must be a positive number');
  }
  const mask = cleanMask(raw);
  const top = maskTop(mask);
  const height = pixelHeight(mask, lms, top);
  const centerX = (px(mask, lms[LM.leftHip]).x + px(mask, lms[LM.rightHip]).x) / 2;
  return { mask, top, height, scale: heightCm / height, centerX };
}

function widthAt(m: Mask, y: number, cx: number): number {
  const w = rowWidth(m, y, cx).width;
  if (w === 0) throw new MeasureError('bad_rows', `no body width at row ${Math.round(y)}`);
  return w;
}

/** Row in [from, to] with the extreme non-zero width (first wins ties); empty rows are skipped. */
function extremeRow(m: Mask, from: number, to: number, cx: number, pick: 'min' | 'max'): number {
  let best = -1;
  let bestW = pick === 'min' ? Infinity : -Infinity;
  for (let y = Math.round(from); y <= Math.round(to); y++) {
    const w = rowWidth(m, y, cx).width;
    if (w > 0 && (pick === 'min' ? w < bestW : w > bestW)) {
      best = y;
      bestW = w;
    }
  }
  if (best < 0) throw new MeasureError('bad_rows', 'no body width in the measurement band');
  return best;
}

/** Top of the gap between the legs: the first background run of CROTCH_MIN_ROWS rows. */
function crotchRow(m: Mask, fromY: number, heel: number, cx: number): number {
  const col = Math.min(m.width - 1, Math.max(0, Math.floor(cx)));
  const end = Math.min(heel, m.height);
  let gapStart = -1;
  for (let y = Math.max(0, Math.round(fromY)); y < end; y++) {
    const background = (m.data[y * m.width + col] ?? 0) < MASK_THRESHOLD;
    if (!background) {
      gapStart = -1;
      continue;
    }
    if (gapStart < 0) gapStart = y;
    if (y - gapStart + 1 >= CROTCH_MIN_ROWS) return gapStart;
  }
  throw new MeasureError('no_leg_gap', 'no gap between the legs found');
}

function assertPlausibleWidth(widthPx: number, shoulderSpanPx: number, what: string): number {
  if (widthPx > shoulderSpanPx * MAX_WIDTH_TO_SHOULDER_SPAN) {
    throw new MeasureError('implausible', `${what} is too wide for the shoulders (arms merged?)`);
  }
  return widthPx;
}

export function measureFront(
  raw: Mask,
  lms: readonly Landmark[],
  heightCm: number,
): FrontMeasurement {
  const f = frame(raw, lms, heightCm);
  const m = f.mask;
  const ls = px(m, lms[LM.leftShoulder]);
  const rs = px(m, lms[LM.rightShoulder]);
  const shoulderY = Math.round((ls.y + rs.y) / 2);
  const hipY = Math.round((px(m, lms[LM.leftHip]).y + px(m, lms[LM.rightHip]).y) / 2);
  const torso = hipY - shoulderY;
  if (torso <= 0) throw new MeasureError('bad_rows', 'hips are not below the shoulders');
  const span = Math.abs(ls.x - rs.x);

  const chestY = Math.round(shoulderY + ROWS.chest * torso);
  const [w0, w1] = ROWS.waistBand;
  const waistY = extremeRow(m, shoulderY + w0 * torso, shoulderY + w1 * torso, f.centerX, 'min');
  const [h0, h1] = ROWS.hipBand;
  const hipRow = extremeRow(m, hipY + h0 * torso, hipY + h1 * torso, f.centerX, 'max');
  const width = (y: number, what: string) =>
    assertPlausibleWidth(widthAt(m, y, f.centerX), span, what) * f.scale;

  const arm = (s: Point, e: Landmark | undefined, w: Landmark | undefined) =>
    polylineLength([s, px(m, e), px(m, w)]);
  const armPx =
    (arm(ls, lms[LM.leftElbow], lms[LM.leftWrist]) +
      arm(rs, lms[LM.rightElbow], lms[LM.rightWrist])) /
    2;

  const heel = heelRow(m, lms);
  const frac = (y: number) => (y - f.top) / f.height;
  return {
    scaleCmPerPx: f.scale,
    chestWidthCm: width(chestY, 'chest'),
    waistWidthCm: width(waistY, 'waist'),
    hipWidthCm: width(hipRow, 'hip'),
    shoulderCm: width(shoulderY, 'shoulder'),
    armCm: armPx * f.scale,
    inseamCm: (heel - crotchRow(m, hipY, heel, f.centerX)) * f.scale,
    rows: { chest: frac(chestY), waist: frac(waistY), hip: frac(hipRow) },
  };
}

/**
 * Depths from the side photo at the same relative heights as the front rows.
 * CALIBRATION_TODO: rows are placed relative to the side mask's own top; posture or hair
 * can shift them slightly. Re-deriving from side landmarks is a v2 refinement.
 */
export function measureSide(
  raw: Mask,
  lms: readonly Landmark[],
  heightCm: number,
  rows: RowFractions,
): SideMeasurement {
  const f = frame(raw, lms, heightCm);
  const depth = (fr: number) => widthAt(f.mask, f.top + fr * f.height, f.centerX) * f.scale;
  return {
    chestDepthCm: depth(rows.chest),
    waistDepthCm: depth(rows.waist),
    hipDepthCm: depth(rows.hip),
  };
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const circumference = (width: number, depth: number): number =>
  ramanujanPerimeter(width / 2, depth / 2) * CLOTHING_CORRECTION;
const camera = (value: number, uncertainty: number) =>
  ({ value: round1(value), uncertainty, source: 'camera' }) as const;

/**
 * Combines front + side into the saved measurement payload (uncalibrated).
 * Throws MeasureError('implausible') when a value falls outside human ranges.
 */
export function toMeasurementPayload(
  front: FrontMeasurement,
  side: SideMeasurement,
  heightCm: number,
): MeasurementPayload {
  const C = DEFAULT_UNCERTAINTY.circumference;
  const L = DEFAULT_UNCERTAINTY.length;
  const parsed = measurementPayloadSchema.safeParse({
    values: {
      height: { value: heightCm, uncertainty: 0, source: 'manual' },
      chest: camera(circumference(front.chestWidthCm, side.chestDepthCm), C),
      waist: camera(circumference(front.waistWidthCm, side.waistDepthCm), C),
      hip: camera(circumference(front.hipWidthCm, side.hipDepthCm), C),
      shoulder: camera(front.shoulderCm, L),
      arm: camera(front.armCm, L),
      inseam: camera(front.inseamCm, L),
    },
    calibrated: false,
  });
  if (!parsed.success) {
    throw new MeasureError('implausible', 'measurements are outside plausible ranges', {
      cause: parsed.error,
    });
  }
  return parsed.data;
}
