import type { Landmark, Mask } from '../types';

export const W = 200;
export const H = 400;

/** Builds a mask where `inside(x, y)` marks body pixels (1) vs background (0). */
export function makeMask(
  width: number,
  height: number,
  inside: (x: number, y: number) => boolean,
): Mask {
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data[y * width + x] = inside(x, y) ? 1 : 0;
    }
  }
  return { width, height, data };
}

/** Pixel x (integer column) lies within half-width `hw` of `cx` (width exactly 2*hw). */
const within = (x: number, cx: number, hw: number) => Math.abs(x + 0.5 - cx) < hw;

/*
 * Human-shaped front fixture (200x400 px). Body top at row 20, heels at row 380
 * => pixel height 360. With heightCm = 180 the scale is 0.5 cm/px.
 * Shoulders row 80, hips row 200 (torso 120 px). Chest row = 80 + 0.3*120 = 116.
 * Torso half-widths: rows [80,140) 30 -> 60 px; [140,190) 24 -> 48 px; [190,240) 33 -> 66 px.
 * Legs from row 240 with a central gap (crotch at row 240). Arms are separate strips.
 */
export const FRONT_EXPECTED = {
  heightCm: 180,
  pixelHeight: 360,
  chestCm: 30,
  waistCm: 24,
  hipCm: 33,
  shoulderCm: 30,
  inseamCm: 70,
  armCm: (Math.hypot(13, 70) + 70) * 0.5,
};

export function frontMask(): Mask {
  return makeMask(W, H, (x, y) => {
    if (y < 20 || y >= 380) return false;
    if (y < 70) return Math.hypot(x + 0.5 - 100, y + 0.5 - 45) < 25; // head
    if (y < 80) return within(x, 100, 10); // neck
    const arm = y >= 85 && y < 230 && ((x >= 52 && x < 62) || (x >= 138 && x < 148));
    if (arm) return true;
    if (y < 140) return within(x, 100, 30);
    if (y < 190) return within(x, 100, 24);
    if (y < 240) return within(x, 100, 33);
    const d = Math.abs(x + 0.5 - 100);
    return d > 4 && d < 30; // two legs
  });
}

const lm = (x: number, y: number, visibility = 0.99): Landmark => ({
  x: x / W,
  y: y / H,
  z: 0,
  visibility,
});

/** 33 MediaPipe pose landmarks consistent with `frontMask()`. */
export function frontLandmarks(): Landmark[] {
  const pts: Landmark[] = Array.from({ length: 33 }, () => lm(100, 200));
  pts[0] = lm(100, 45); // nose
  pts[11] = lm(70, 80); // left shoulder (image left)
  pts[12] = lm(130, 80);
  pts[13] = lm(57, 150); // elbows
  pts[14] = lm(143, 150);
  pts[15] = lm(57, 220); // wrists
  pts[16] = lm(143, 220);
  pts[23] = lm(85, 200); // hips
  pts[24] = lm(115, 200);
  pts[25] = lm(85, 300); // knees
  pts[26] = lm(115, 300);
  pts[27] = lm(85, 370); // ankles
  pts[28] = lm(115, 370);
  pts[29] = lm(85, 380); // heels
  pts[30] = lm(115, 380);
  pts[31] = lm(80, 385); // foot index
  pts[32] = lm(120, 385);
  return pts;
}

/*
 * Side fixture: same body top/heel rows. Depth half-widths around x=100:
 * chest region 22 -> 44 px (22 cm), waist region 20 -> 40 px (20 cm), hip region 23 -> 46 px (23 cm).
 */
export const SIDE_EXPECTED = { chestDepthCm: 22, waistDepthCm: 20, hipDepthCm: 23 };

export function sideMask(): Mask {
  return makeMask(W, H, (x, y) => {
    if (y < 20 || y >= 380) return false;
    if (y < 70) return Math.hypot(x + 0.5 - 100, y + 0.5 - 45) < 25;
    if (y < 80) return within(x, 100, 8);
    if (y < 140) return within(x, 100, 22);
    if (y < 190) return within(x, 100, 20);
    if (y < 240) return within(x, 100, 23);
    return within(x, 100, 12); // legs overlap in profile
  });
}

export function sideLandmarks(): Landmark[] {
  const pts: Landmark[] = Array.from({ length: 33 }, () => lm(100, 200));
  pts[0] = lm(112, 45);
  pts[11] = lm(101, 80);
  pts[12] = lm(99, 80);
  pts[13] = lm(102, 150);
  pts[14] = lm(98, 150);
  pts[15] = lm(103, 220);
  pts[16] = lm(97, 220);
  pts[23] = lm(101, 200);
  pts[24] = lm(99, 200);
  pts[25] = lm(101, 300);
  pts[26] = lm(99, 300);
  pts[27] = lm(101, 370);
  pts[28] = lm(99, 370);
  pts[29] = lm(98, 380);
  pts[30] = lm(97, 380);
  pts[31] = lm(110, 385);
  pts[32] = lm(109, 385);
  return pts;
}
