import { describe, expect, it } from 'vitest';
import { checkPose } from './pose';
import { measureFront, measureSide, toMeasurementPayload } from './measure';
import { maskTop } from './mask';
import { MeasureError, type Landmark, type Mask } from './types';
import {
  FRONT_EXPECTED as F,
  frontLandmarks,
  frontMask,
  sideLandmarks,
  sideMask,
  W,
  H,
} from './fixtures/synthetic';

const ASPECT = W / H;

function withPixels(m: Mask, pixels: [number, number, number][]): Mask {
  const data = Float32Array.from(m.data);
  for (const [x, y, v] of pixels) data[y * m.width + x] = v;
  return { ...m, data };
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
    return undefined;
  } catch (e) {
    return e instanceof MeasureError ? e.code : `other:${(e as Error).name}`;
  }
}

const setLm = (lms: readonly Landmark[], i: number, patch: Partial<Landmark>): Landmark[] =>
  lms.map((l, j) => (j === i ? { ...l, ...patch } : l));

describe('noisy masks', () => {
  it('ignores a stray noise pixel above the head', () => {
    const m = withPixels(frontMask(), [[100, 5, 1]]);
    expect(maskTop(m)).toBe(20);
    expect(measureFront(m, frontLandmarks(), F.heightCm).scaleCmPerPx).toBeCloseTo(0.5, 10);
  });

  it('survives a one-pixel hole on the centre column in the waist band', () => {
    const m = withPixels(frontMask(), [
      [100, 150, 0],
      [100, 151, 0],
    ]);
    expect(measureFront(m, frontLandmarks(), F.heightCm).waistWidthCm).toBeCloseTo(F.waistCm, 6);
  });

  it('survives an off-centre hole that would otherwise halve a row', () => {
    const m = withPixels(frontMask(), [[85, 150, 0]]);
    expect(measureFront(m, frontLandmarks(), F.heightCm).waistWidthCm).toBeCloseTo(F.waistCm, 6);
  });

  it('does not close the gap between arm and torso or between the legs', () => {
    const front = measureFront(frontMask(), frontLandmarks(), F.heightCm);
    expect(front.chestWidthCm).toBeCloseTo(F.chestCm, 6);
    expect(front.inseamCm).toBeCloseTo(F.inseamCm, 6);
  });

  it('ignores a torso hole when finding the crotch', () => {
    const m = withPixels(frontMask(), [[100, 210, 0]]);
    expect(measureFront(m, frontLandmarks(), F.heightCm).inseamCm).toBeCloseTo(F.inseamCm, 6);
  });

  it('rejects a mask whose data does not match its size', () => {
    const bad: Mask = { width: 200, height: 400, data: new Float32Array(10) };
    expect(codeOf(() => measureFront(bad, frontLandmarks(), F.heightCm))).toBe('invalid_input');
  });
});

describe('input validation', () => {
  it('rejects invalid heights with a MeasureError', () => {
    for (const h of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(codeOf(() => measureFront(frontMask(), frontLandmarks(), h))).toBe('invalid_input');
    }
  });

  it('reports missing landmarks', () => {
    expect(codeOf(() => measureFront(frontMask(), frontLandmarks().slice(0, 20), F.heightCm))).toBe(
      'missing_landmark',
    );
  });

  it('rejects rows wider than plausible (arms merged into the torso)', () => {
    // Fill the arm-torso gaps across the chest rows so arms join the torso.
    const pixels: [number, number, number][] = [];
    for (let y = 85; y < 140; y++) for (let x = 52; x < 148; x++) pixels.push([x, y, 1]);
    const narrowShoulders = setLm(setLm(frontLandmarks(), 11, { x: 90 / W }), 12, { x: 110 / W });
    expect(
      codeOf(() => measureFront(withPixels(frontMask(), pixels), narrowShoulders, F.heightCm)),
    ).toBe('implausible');
  });

  it('flags implausible combined results', () => {
    const front = measureFront(frontMask(), frontLandmarks(), F.heightCm);
    const side = measureSide(sideMask(), sideLandmarks(), F.heightCm, front.rows);
    expect(codeOf(() => toMeasurementPayload({ ...front, armCm: 500 }, side, F.heightCm))).toBe(
      'implausible',
    );
  });
});

describe('pose robustness', () => {
  it('asks for arms out when hands rest at the hips', () => {
    let lms = setLm(frontLandmarks(), 15, { x: 66 / W });
    lms = setLm(lms, 16, { x: 134 / W });
    expect(checkPose('front', lms, ASPECT).issues).toContain('arms_out');
  });

  it('asks for arms down from a T-pose', () => {
    let lms = setLm(frontLandmarks(), 15, { x: 10 / W, y: 82 / H });
    lms = setLm(lms, 16, { x: 190 / W, y: 82 / H });
    expect(checkPose('front', lms, ASPECT).issues).toContain('arms_out');
  });

  it('asks for arms out when the wrists are not visible', () => {
    const lms = setLm(frontLandmarks(), 15, { visibility: 0.2 });
    expect(checkPose('front', lms, ASPECT).issues).toContain('arms_out');
  });

  it('asks to stand with feet apart when the ankles touch', () => {
    let lms = setLm(frontLandmarks(), 27, { x: 98 / W });
    lms = setLm(lms, 28, { x: 102 / W });
    expect(checkPose('front', lms, ASPECT).issues).toContain('feet_apart');
  });

  it('asks to step back when a heel is out of frame or barely visible', () => {
    expect(checkPose('front', setLm(frontLandmarks(), 29, { y: 1.02 }), ASPECT).issues).toEqual([
      'step_back',
    ]);
    expect(
      checkPose('front', setLm(frontLandmarks(), 30, { visibility: 0.5 }), ASPECT).issues,
    ).toEqual(['step_back']);
  });

  it('asks to step back when the head touches the top edge', () => {
    expect(checkPose('front', setLm(frontLandmarks(), 0, { y: 0.01 }), ASPECT).issues).toEqual([
      'step_back',
    ]);
  });
});
