import {
  frontLandmarks,
  frontMask,
  sideLandmarks,
  sideMask,
  W,
  H,
} from '@sukatshare/measure/fixtures';
import type { PoseDetector } from './detector';

/**
 * Test double for e2e: returns the synthetic 180 cm body from the measure package,
 * ignoring the camera image. Only loaded when the server enables it.
 */
export function createFakeDetector(): PoseDetector {
  const detect = (view: 'front' | 'side') =>
    view === 'front'
      ? { landmarks: frontLandmarks(), mask: frontMask(), aspect: W / H }
      : { landmarks: sideLandmarks(), mask: sideMask(), aspect: W / H };
  return {
    detectVideo: (_source, _ts, view) => detect(view),
    detectImage: async (_source, view) => detect(view),
    close: () => undefined,
  };
}

/** Height that makes the synthetic fixtures produce realistic values. */
export const FAKE_HEIGHT_CM = 180;
