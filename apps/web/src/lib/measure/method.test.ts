import { describe, expect, it } from 'vitest';
import type { MeasurementPayload } from '@sukatshare/shared';
import { methodOf } from './method';

const v = (source: 'camera' | 'manual', value = 80) => ({ value, uncertainty: 2, source });
const payload = (src: 'camera' | 'manual', override?: 'camera' | 'manual'): MeasurementPayload => ({
  values: {
    height: v('manual', 170),
    chest: v(override ?? src, 90),
    waist: v(src, 75),
    hip: v(src, 95),
    shoulder: v(src, 42),
    arm: v(src, 58),
    inseam: v(src, 78),
  },
  calibrated: false,
});

describe('methodOf', () => {
  it('derives camera, manual and mixed', () => {
    expect(methodOf(payload('camera'))).toBe('camera');
    expect(methodOf(payload('manual'))).toBe('manual');
    expect(methodOf(payload('camera', 'manual'))).toBe('mixed');
  });
});
