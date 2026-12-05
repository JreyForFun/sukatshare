import {
  FilesetResolver,
  PoseLandmarker,
  type PoseLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type { Detection, DetectorSource, PoseDetector } from './detector';

/** Same-origin assets copied by scripts/fetch-models.mjs (no third-party requests). */
const WASM_BASE = '/mediapipe';
const MODEL_PATH = '/models/pose_landmarker_lite.task';

function sourceAspect(source: DetectorSource): number {
  if (source instanceof HTMLVideoElement) return source.videoWidth / source.videoHeight;
  return source.width / source.height;
}

/** Copies the first pose + mask out of MediaPipe memory, then releases the mask. */
function toDetection(result: PoseLandmarkerResult, aspect: number): Detection | null {
  const masks = result.segmentationMasks ?? [];
  try {
    const landmarks = result.landmarks[0];
    const mpMask = masks[0];
    if (!landmarks || !mpMask) return null;
    return {
      landmarks: landmarks.map((l) => ({ x: l.x, y: l.y, z: l.z, visibility: l.visibility })),
      mask: {
        width: mpMask.width,
        height: mpMask.height,
        data: new Float32Array(mpMask.getAsFloat32Array()),
      },
      aspect,
    };
  } finally {
    for (const m of masks) m.close();
  }
}

export async function createMediaPipeDetector(): Promise<PoseDetector> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
  const create = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_PATH, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      outputSegmentationMasks: true,
    });
  // Older phones without usable WebGL fall back to the (slower) CPU path.
  const landmarker = await create('GPU').catch(() => create('CPU'));
  let mode: 'VIDEO' | 'IMAGE' = 'VIDEO';
  const setMode = async (next: 'VIDEO' | 'IMAGE') => {
    if (mode === next) return;
    await landmarker.setOptions({ runningMode: next });
    mode = next;
  };
  return {
    detectVideo(source, timestampMs) {
      if (mode !== 'VIDEO') return null;
      return toDetection(landmarker.detectForVideo(source, timestampMs), sourceAspect(source));
    },
    async detectImage(source) {
      await setMode('IMAGE');
      try {
        return toDetection(landmarker.detect(source), sourceAspect(source));
      } finally {
        await setMode('VIDEO');
      }
    },
    close() {
      landmarker.close();
    },
  };
}
