/*
 * Measurement constants. CALIBRATION_TODO: every value here is a starting estimate.
 * Update them from the tape-vs-camera calibration session (see docs/calibration.md).
 */

/** Mask values at or above this count as body pixels. */
export const MASK_THRESHOLD = 0.5;

/** Mask clean-up: background gaps up to this fraction of the width are filled per row. */
export const GAP_FILL_FRACTION = 0.015;
/** The top of the body is the first row with a run at least this wide (fraction of width). */
export const MIN_TOP_RUN_FRACTION = 0.01;
/** A leg gap must persist for this many rows to count as the crotch. */
export const CROTCH_MIN_ROWS = 3;
/** CALIBRATION_TODO: a torso row wider than this x the landmark shoulder span means arms merged. */
export const MAX_WIDTH_TO_SHOULDER_SPAN = 2;

/** CALIBRATION_TODO: clothing adds bulk; scale ellipse circumferences down. */
export const CLOTHING_CORRECTION = 0.97;

/** CALIBRATION_TODO: default +/- cm until calibrated. */
export const DEFAULT_UNCERTAINTY = Object.freeze({ circumference: 3, length: 2 });

/** Row positions as fractions of the shoulder->hip torso length. */
export const ROWS = Object.freeze({
  chest: 0.3,
  waistBand: Object.freeze([0.55, 0.85] as const),
  /** Hip band, relative to the hip landmark row. */
  hipBand: Object.freeze([-0.05, 0.15] as const),
});

/** Pose check thresholds. */
export const POSE = Object.freeze({
  minVisibility: 0.6,
  /** Mid-hip x must stay inside [0.5 - c, 0.5 + c]. */
  centerTolerance: 0.15,
  /** Shoulder span / torso height (in pixels): front needs at least this. */
  frontMinSpanRatio: 0.35,
  /** Side view needs at most this. */
  sideMaxSpanRatio: 0.2,
  /** Each wrist must be at least this many shoulder half-spans from the body centre. */
  armsOutMinRatio: 1.35,
  /** Wrists must hang below the shoulders by this fraction of the torso (no T-pose). */
  wristsBelowShoulderTorso: 0.25,
  /** Ankle span must be at least this fraction of the hip span (legs apart for the crotch gap). */
  feetApartMinRatio: 0.6,
  /** The nose must be at least this far from the top edge (head not clipped). */
  headMargin: 0.03,
});
