import { describe, expect, it } from 'vitest';
import { measurementPayloadSchema } from '@sukatshare/shared';
import { createFakeDetector, FAKE_HEIGHT_CM } from './fake-detector';
import { processCaptures } from './process';

describe('processCaptures', () => {
  it('produces a valid payload from the fake detector captures', async () => {
    const d = createFakeDetector();
    const front = d.detectVideo({} as HTMLCanvasElement, 0, 'front');
    const side = await d.detectImage({} as HTMLCanvasElement, 'side');
    const res = processCaptures(front!, side!, FAKE_HEIGHT_CM);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(measurementPayloadSchema.safeParse(res.payload).success).toBe(true);
    expect(res.payload.values.height.value).toBe(180);
    expect(res.payload.values.chest.source).toBe('camera');
    expect(res.payload.calibrated).toBe(false);
  });

  it('returns an error code instead of throwing on bad input', async () => {
    const d = createFakeDetector();
    const front = d.detectVideo({} as HTMLCanvasElement, 0, 'front')!;
    const broken = { ...front, landmarks: [] };
    const res = processCaptures(broken, front, 170);
    expect(res).toEqual({ ok: false, error: expect.any(String) });
  });
});
