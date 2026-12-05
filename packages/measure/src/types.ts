/** MediaPipe normalized landmark (x, y in [0, 1] of image width/height). */
export interface Landmark {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly visibility: number;
}

/** Person segmentation mask, row-major, values 0..1. */
export interface Mask {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
}

export type View = 'front' | 'side';

export type PoseIssue =
  | 'step_back'
  | 'move_left'
  | 'move_right'
  | 'face_camera'
  | 'turn_side'
  | 'arms_out'
  | 'feet_apart';

export type MeasureErrorCode =
  'invalid_input' | 'missing_landmark' | 'no_body' | 'bad_rows' | 'no_leg_gap' | 'implausible';

export class MeasureError extends Error {
  readonly code: MeasureErrorCode;
  constructor(code: MeasureErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'MeasureError';
    this.code = code;
  }
}

/** MediaPipe Pose landmark indices used here. */
export const LM = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftAnkle: 27,
  rightAnkle: 28,
  leftHeel: 29,
  rightHeel: 30,
} as const;
