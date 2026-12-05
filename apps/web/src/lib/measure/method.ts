import type { MeasurementMethod, MeasurementPayload } from '@sukatshare/shared';

/** camera / manual / mixed, derived from per-dimension sources (height is always typed in). */
export function methodOf(payload: MeasurementPayload): MeasurementMethod {
  const { height: _height, ...rest } = payload.values;
  const sources = new Set(Object.values(rest).map((v) => v.source));
  if (sources.size === 1) return sources.has('camera') ? 'camera' : 'manual';
  return 'mixed';
}
