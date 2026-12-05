import { describe, expect, it } from 'vitest';
import { measurementPayloadSchema } from '@sukatshare/shared';
import { measureFront, measureSide, toMeasurementPayload as combine } from './measure';
import { ramanujanPerimeter } from './geometry';
import { CLOTHING_CORRECTION, DEFAULT_UNCERTAINTY } from './constants';
import { MeasureError } from './types';
import {
  FRONT_EXPECTED as F,
  SIDE_EXPECTED as S,
  frontLandmarks,
  frontMask,
  sideLandmarks,
  sideMask,
  makeMask,
} from './fixtures/synthetic';

describe('measureFront', () => {
  const front = measureFront(frontMask(), frontLandmarks(), F.heightCm);

  it('scales by user height over pixel height', () => {
    expect(front.scaleCmPerPx).toBeCloseTo(0.5, 10);
  });

  it('measures chest, waist and hip widths at the derived rows', () => {
    expect(front.chestWidthCm).toBeCloseTo(F.chestCm, 6);
    expect(front.waistWidthCm).toBeCloseTo(F.waistCm, 6);
    expect(front.hipWidthCm).toBeCloseTo(F.hipCm, 6);
  });

  it('measures shoulder, arm and inseam', () => {
    expect(front.shoulderCm).toBeCloseTo(F.shoulderCm, 6);
    expect(front.armCm).toBeCloseTo(F.armCm, 6);
    expect(front.inseamCm).toBeCloseTo(F.inseamCm, 6);
  });

  it('reports row positions as fractions of body height', () => {
    expect(front.rows.chest).toBeCloseTo((116 - 20) / 360, 6);
    expect(front.rows.waist).toBeCloseTo((146 - 20) / 360, 6);
    expect(front.rows.hip).toBeCloseTo((194 - 20) / 360, 6);
  });

  it('throws when the measurement rows have no width', () => {
    const lms = frontLandmarks().map((l, i) => (i === 23 || i === 24 ? { ...l, x: 0.02 } : l));
    expect(() => measureFront(frontMask(), lms, F.heightCm)).toThrow(MeasureError);
  });

  it('rejects a non-positive height', () => {
    expect(() => measureFront(frontMask(), frontLandmarks(), 0)).toThrow(MeasureError);
  });

  it('throws when no leg gap is found', () => {
    const solid = makeMask(200, 400, (x, y) => y >= 20 && y < 380 && Math.abs(x + 0.5 - 100) < 30);
    try {
      measureFront(solid, frontLandmarks(), F.heightCm);
      expect.unreachable();
    } catch (e) {
      expect((e as MeasureError).code).toBe('no_leg_gap');
    }
  });
});

describe('measureSide', () => {
  it('measures depths at the front rows', () => {
    const front = measureFront(frontMask(), frontLandmarks(), F.heightCm);
    const side = measureSide(sideMask(), sideLandmarks(), F.heightCm, front.rows);
    expect(side.chestDepthCm).toBeCloseTo(S.chestDepthCm, 6);
    expect(side.waistDepthCm).toBeCloseTo(S.waistDepthCm, 6);
    expect(side.hipDepthCm).toBeCloseTo(S.hipDepthCm, 6);
  });

  it('throws when a depth row is empty', () => {
    const front = measureFront(frontMask(), frontLandmarks(), F.heightCm);
    const lms = sideLandmarks().map((l, i) => (i === 23 || i === 24 ? { ...l, x: 0.01 } : l));
    expect(() => measureSide(sideMask(), lms, F.heightCm, front.rows)).toThrow(MeasureError);
  });
});

describe('combine', () => {
  const front = measureFront(frontMask(), frontLandmarks(), F.heightCm);
  const side = measureSide(sideMask(), sideLandmarks(), F.heightCm, front.rows);
  const result = combine(front, side, F.heightCm);
  const circ = (w: number, d: number) =>
    Math.round(ramanujanPerimeter(w / 2, d / 2) * CLOTHING_CORRECTION * 10) / 10;

  it('computes circumferences from width and depth ellipses', () => {
    expect(result.values.chest.value).toBe(circ(F.chestCm, S.chestDepthCm));
    expect(result.values.waist.value).toBe(circ(F.waistCm, S.waistDepthCm));
    expect(result.values.hip.value).toBe(circ(F.hipCm, S.hipDepthCm));
  });

  it('passes through lengths rounded to 0.1 cm', () => {
    expect(result.values.shoulder.value).toBe(30);
    expect(result.values.arm.value).toBe(Math.round(F.armCm * 10) / 10);
    expect(result.values.inseam.value).toBe(70);
  });

  it('marks camera values with default uncertainty and keeps height as entered', () => {
    expect(result.values.chest).toMatchObject({
      uncertainty: DEFAULT_UNCERTAINTY.circumference,
      source: 'camera',
    });
    expect(result.values.arm.uncertainty).toBe(DEFAULT_UNCERTAINTY.length);
    expect(result.values.height).toEqual({ value: 180, uncertainty: 0, source: 'manual' });
    expect(result.calibrated).toBe(false);
  });

  it('produces a payload that passes the shared schema', () => {
    expect(measurementPayloadSchema.safeParse(result).success).toBe(true);
  });
});
