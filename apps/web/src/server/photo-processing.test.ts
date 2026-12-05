import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { MAX_PHOTO_BYTES, processPhoto } from './photo-processing';

async function jpegWithExif(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#0f766e' } })
    .withExif({ IFD0: { Copyright: 'secret-gps-owner', Make: 'TestCam' } })
    .jpeg()
    .toBuffer();
}

const asUpload = (buf: Buffer, type: string) => ({
  type,
  size: buf.length,
  bytes: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer,
});

describe('processPhoto', () => {
  it('re-encodes to webp, strips metadata and caps the longest edge at 1200px', async () => {
    const input = await jpegWithExif(2400, 1600);
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const res = await processPhoto(asUpload(input, 'image/jpeg'));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const meta = await sharp(res.webp).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(800);
    expect(meta.exif).toBeUndefined();
    expect(res.webp.includes(Buffer.from('secret-gps-owner'))).toBe(false);
  });

  it('does not enlarge small photos', async () => {
    const png = await sharp({
      create: { width: 300, height: 200, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer();
    const res = await processPhoto(asUpload(png, 'image/png'));
    expect(res.ok && (await sharp(res.webp).metadata()).width).toBe(300);
  });

  it('rejects unsupported declared types and mismatched content', async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } })
      .png()
      .toBuffer();
    expect(await processPhoto(asUpload(png, 'image/gif'))).toEqual({
      ok: false,
      error: 'photoType',
    });
    expect(await processPhoto(asUpload(png, 'image/jpeg'))).toEqual({
      ok: false,
      error: 'photoType',
    });
  });

  it('rejects oversized and unreadable files', async () => {
    expect(
      await processPhoto({
        type: 'image/jpeg',
        size: MAX_PHOTO_BYTES + 1,
        bytes: async () => new ArrayBuffer(0),
      }),
    ).toEqual({ ok: false, error: 'photoTooLarge' });
    expect(await processPhoto(asUpload(Buffer.from('not an image'), 'image/jpeg'))).toMatchObject({
      ok: false,
      error: 'photoUnreadable',
      cause: expect.any(Error),
    });
  });
});
