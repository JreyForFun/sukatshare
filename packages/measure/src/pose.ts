import { POSE } from './constants';
import { LM, type Landmark, type PoseIssue, type View } from './types';

export interface PoseCheck {
  readonly ok: boolean;
  readonly issues: readonly PoseIssue[];
}

const usable = (l: Landmark | undefined): l is Landmark =>
  !!l && l.visibility >= POSE.minVisibility && l.x >= 0 && l.x <= 1 && l.y >= 0 && l.y <= 1;

const STEP_BACK: PoseCheck = Object.freeze({
  ok: false,
  issues: Object.freeze<PoseIssue[]>(['step_back']),
});

/**
 * Checks whether the pose is usable for the given view. Issue codes drive voice guidance.
 * `aspect` = image width / height, so horizontal and vertical spans compare in pixels.
 */
export function checkPose(view: View, landmarks: readonly Landmark[], aspect: number): PoseCheck {
  const nose = landmarks[LM.nose];
  const ls = landmarks[LM.leftShoulder];
  const rs = landmarks[LM.rightShoulder];
  const lh = landmarks[LM.leftHip];
  const rh = landmarks[LM.rightHip];
  const la = landmarks[LM.leftAnkle];
  const ra = landmarks[LM.rightAnkle];
  const lheel = landmarks[LM.leftHeel];
  const rheel = landmarks[LM.rightHeel];
  if (
    !usable(nose) ||
    !usable(ls) ||
    !usable(rs) ||
    !usable(lh) ||
    !usable(rh) ||
    !usable(la) ||
    !usable(ra) ||
    !usable(lheel) ||
    !usable(rheel) ||
    nose.y < POSE.headMargin
  ) {
    return STEP_BACK;
  }

  const issues: PoseIssue[] = [];
  const centerX = (lh.x + rh.x) / 2;
  if (centerX > 0.5 + POSE.centerTolerance) issues.push('move_left');
  else if (centerX < 0.5 - POSE.centerTolerance) issues.push('move_right');

  const torso = Math.max((lh.y + rh.y) / 2 - (ls.y + rs.y) / 2, 1e-6);
  const spanRatio = (Math.abs(ls.x - rs.x) * aspect) / torso;

  if (view === 'side') {
    if (spanRatio > POSE.sideMaxSpanRatio) issues.push('turn_side');
    return { ok: issues.length === 0, issues };
  }
  if (spanRatio < POSE.frontMinSpanRatio) {
    issues.push('face_camera');
  } else {
    if (!armsOut(landmarks, ls, rs, torso)) issues.push('arms_out');
    if (Math.abs(la.x - ra.x) < Math.abs(lh.x - rh.x) * POSE.feetApartMinRatio) {
      issues.push('feet_apart');
    }
  }
  return { ok: issues.length === 0, issues };
}

function armsOut(lms: readonly Landmark[], ls: Landmark, rs: Landmark, torso: number): boolean {
  const arms = [lms[LM.leftElbow], lms[LM.rightElbow], lms[LM.leftWrist], lms[LM.rightWrist]];
  if (!arms.every(usable)) return false;
  const [, , lw, rw] = arms as [Landmark, Landmark, Landmark, Landmark];
  const bodyX = (ls.x + rs.x) / 2;
  const minDist = (Math.abs(ls.x - rs.x) / 2) * POSE.armsOutMinRatio;
  const minWristY = Math.max(ls.y, rs.y) + torso * POSE.wristsBelowShoulderTorso;
  return [lw, rw].every((w) => Math.abs(w.x - bodyX) >= minDist && w.y >= minWristY);
}
