import { describe, expect, it } from 'vitest';
import { checkPose } from './pose';
import { frontLandmarks, sideLandmarks, W, H } from './fixtures/synthetic';
import type { Landmark } from './types';

const ASPECT = W / H;
const shiftX = (lms: Landmark[], dx: number) => lms.map((l) => ({ ...l, x: l.x + dx }));

describe('checkPose', () => {
  it('accepts a good front pose', () => {
    expect(checkPose('front', frontLandmarks(), ASPECT)).toEqual({ ok: true, issues: [] });
  });

  it('accepts a good side pose', () => {
    expect(checkPose('side', sideLandmarks(), ASPECT)).toEqual({ ok: true, issues: [] });
  });

  it('asks to step back when the feet are not visible', () => {
    const lms = frontLandmarks().map((l, i) => (i === 27 ? { ...l, visibility: 0.3 } : l));
    const r = checkPose('front', lms, ASPECT);
    expect(r.ok).toBe(false);
    expect(r.issues).toEqual(['step_back']);
  });

  it('asks to step back when the head is cut off', () => {
    const lms = frontLandmarks().map((l, i) => (i === 0 ? { ...l, y: -0.02 } : l));
    expect(checkPose('front', lms, ASPECT).issues).toContain('step_back');
  });

  it('asks the user to re-center', () => {
    expect(checkPose('front', shiftX(frontLandmarks(), 0.25), ASPECT).issues).toContain(
      'move_left',
    );
    expect(checkPose('front', shiftX(frontLandmarks(), -0.25), ASPECT).issues).toContain(
      'move_right',
    );
  });

  it('asks to face the camera when a side pose is used for the front photo', () => {
    expect(checkPose('front', sideLandmarks(), ASPECT).issues).toContain('face_camera');
  });

  it('asks to turn sideways when a front pose is used for the side photo', () => {
    expect(checkPose('side', frontLandmarks(), ASPECT).issues).toContain('turn_side');
  });

  it('asks for arms out when the wrists are against the body', () => {
    const lms = frontLandmarks();
    lms[15] = { ...lms[15]!, x: 78 / W };
    lms[16] = { ...lms[16]!, x: 122 / W };
    expect(checkPose('front', lms, ASPECT).issues).toEqual(['arms_out']);
  });

  it('does not require arms out in the side view', () => {
    expect(checkPose('side', sideLandmarks(), ASPECT).issues).not.toContain('arms_out');
  });

  it('reports step_back when landmarks are missing', () => {
    expect(checkPose('front', [], ASPECT)).toEqual({ ok: false, issues: ['step_back'] });
  });
});
