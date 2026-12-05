import { GAP_FILL_FRACTION, MASK_THRESHOLD, MIN_TOP_RUN_FRACTION } from './constants';
import { LM, MeasureError, type Landmark, type Mask } from './types';

const isBody = (m: Mask, x: number, y: number): boolean =>
  (m.data[y * m.width + x] ?? 0) >= MASK_THRESHOLD;

export function assertMask(m: Mask): void {
  if (!Number.isInteger(m.width) || !Number.isInteger(m.height) || m.width <= 0 || m.height <= 0) {
    throw new MeasureError('invalid_input', 'mask size must be positive integers');
  }
  if (m.data.length !== m.width * m.height) {
    throw new MeasureError('invalid_input', 'mask data length does not match its size');
  }
}

/**
 * Binarizes the mask and fills short background gaps inside each row (segmentation holes).
 * Gaps wider than GAP_FILL_FRACTION of the width (arm/torso, between legs) are kept.
 */
export function cleanMask(m: Mask): Mask {
  assertMask(m);
  const maxGap = Math.max(1, Math.round(m.width * GAP_FILL_FRACTION));
  const data = new Float32Array(m.width * m.height);
  for (let y = 0; y < m.height; y++) {
    let lastBody = -1;
    for (let x = 0; x < m.width; x++) {
      if (!isBody(m, x, y)) continue;
      const gap = x - lastBody - 1;
      const from = lastBody >= 0 && gap <= maxGap ? lastBody + 1 : x;
      data.fill(1, y * m.width + from, y * m.width + x + 1);
      lastBody = x;
    }
  }
  return { width: m.width, height: m.height, data };
}

/** First row (from the top) with a body run of at least MIN_TOP_RUN_FRACTION width, or -1. */
export function maskTop(m: Mask): number {
  const minRun = Math.max(3, Math.round(m.width * MIN_TOP_RUN_FRACTION));
  for (let y = 0; y < m.height; y++) {
    let run = 0;
    for (let x = 0; x < m.width; x++) {
      run = isBody(m, x, y) ? run + 1 : 0;
      if (run >= minRun) return y;
    }
  }
  return -1;
}

/** Heel row in pixels (lowest of the two heels), clamped to the image. */
export function heelRow(m: Mask, landmarks: readonly Landmark[]): number {
  const l = landmarks[LM.leftHeel];
  const r = landmarks[LM.rightHeel];
  if (!l || !r) throw new MeasureError('missing_landmark', 'heel landmarks missing');
  return Math.min(m.height, Math.round(Math.max(l.y, r.y) * m.height));
}

/** Body height in pixels: top mask row to the heels. */
export function pixelHeight(m: Mask, landmarks: readonly Landmark[], top = maskTop(m)): number {
  if (top < 0) throw new MeasureError('no_body', 'mask is empty');
  const heel = heelRow(m, landmarks);
  if (heel <= top) throw new MeasureError('no_body', 'heels are above the top of the body');
  return heel - top;
}

export interface Run {
  readonly left: number;
  readonly right: number;
  readonly width: number;
}

const EMPTY: Run = Object.freeze({ left: 0, right: -1, width: 0 });

/** Contiguous run of body pixels on row `y` that contains column `centerX` (else width 0). */
export function rowWidth(m: Mask, y: number, centerX: number): Run {
  const row = Math.round(y);
  const cx = Math.floor(centerX);
  if (row < 0 || row >= m.height || cx < 0 || cx >= m.width) return EMPTY;
  if (!isBody(m, cx, row)) return EMPTY;
  let left = cx;
  while (left > 0 && isBody(m, left - 1, row)) left--;
  let right = cx;
  while (right < m.width - 1 && isBody(m, right + 1, row)) right++;
  return { left, right, width: right - left + 1 };
}
