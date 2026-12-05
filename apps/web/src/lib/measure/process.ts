import type { MeasurementPayload } from '@sukatshare/shared';
import {
  MeasureError,
  measureFront,
  measureSide,
  toMeasurementPayload,
  type MeasureErrorCode,
} from '@sukatshare/measure';
import type { Detection } from './detector';

export type ProcessResult =
  { ok: true; payload: MeasurementPayload } | { ok: false; error: MeasureErrorCode };

/** Turns the two captured detections into a measurement payload (pure, on-device). */
export function processCaptures(
  front: Detection,
  side: Detection,
  heightCm: number,
): ProcessResult {
  try {
    const f = measureFront(front.mask, front.landmarks, heightCm);
    const s = measureSide(side.mask, side.landmarks, heightCm, f.rows);
    return { ok: true, payload: toMeasurementPayload(f, s, heightCm) };
  } catch (err) {
    if (err instanceof MeasureError) return { ok: false, error: err.code };
    return { ok: false, error: 'invalid_input' };
  }
}
