import type { Landmark, Mask } from '@sukatshare/measure';

/** One pose detection: landmarks plus a person-segmentation mask, all in memory only. */
export interface Detection {
  readonly landmarks: readonly Landmark[];
  readonly mask: Mask;
  /** Source image width / height, for pose checks. */
  readonly aspect: number;
}

export type DetectorSource = HTMLVideoElement | HTMLCanvasElement | ImageBitmap;

/**
 * Pose detector seam. The real one wraps MediaPipe; e2e tests inject a fake through
 * `?detector=fake` (only when the server enables it). Nothing here ever leaves the device.
 */
export interface PoseDetector {
  /** Live camera frames. `timestampMs` must increase between calls. */
  detectVideo(
    source: DetectorSource,
    timestampMs: number,
    view: 'front' | 'side',
  ): Detection | null;
  /** A single still image (gallery photo). */
  detectImage(source: DetectorSource, view: 'front' | 'side'): Promise<Detection | null>;
  close(): void;
}
