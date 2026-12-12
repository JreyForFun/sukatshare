import { describe, expect, it } from 'vitest';
import {
  CLIENT_MAX_EDGE,
  SHRINK_ABOVE_BYTES,
  fitWithin,
  jpegName,
  shrinkPhoto,
} from './shrink-photo';

describe('fitWithin', () => {
  it('scales the longest edge down to the limit and keeps the aspect ratio', () => {
    expect(fitWithin({ width: 4032, height: 3024 }, CLIENT_MAX_EDGE)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(fitWithin({ width: 3000, height: 4000 }, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it('never enlarges and never returns a zero edge', () => {
    expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin({ width: 10_000, height: 1 }, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe('jpegName', () => {
  it('swaps the extension for .jpg', () => {
    expect(jpegName('polo.png')).toBe('polo.jpg');
    expect(jpegName('IMG_0042.JPEG')).toBe('IMG_0042.jpg');
    expect(jpegName('no-extension')).toBe('no-extension.jpg');
    expect(jpegName('.png')).toBe('photo.jpg');
  });
});

describe('shrinkPhoto', () => {
  it('sends small files unchanged', async () => {
    const small = new File([new Uint8Array(SHRINK_ABOVE_BYTES)], 'a.jpg', { type: 'image/jpeg' });
    expect(await shrinkPhoto(small)).toBe(small);
  });

  it('falls back to the original where the browser cannot decode images', async () => {
    // Node has no createImageBitmap, like a very old browser: the upload goes ahead as is.
    const big = new File([new Uint8Array(SHRINK_ABOVE_BYTES + 1)], 'b.jpg', {
      type: 'image/jpeg',
    });
    expect(await shrinkPhoto(big)).toBe(big);
  });
});
