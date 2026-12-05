import sharp from 'sharp';

// Bound memory under concurrent uploads: no libvips cache, at most 2 worker threads per image.
sharp.cache(false);
sharp.concurrency(2);

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTO_EDGE = 1200;
/** ~24 MP decodes to ~96 MB RGBA; enough for phone photos without risking OOM. */
const MAX_INPUT_PIXELS = 24_000_000;
const WEBP_QUALITY = 80;

/** Declared types we accept; the decoded format is checked too (the header can lie). */
const ALLOWED_MIME = new Map([
  ['image/jpeg', 'jpeg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export type PhotoError = 'photoTooLarge' | 'photoType' | 'photoUnreadable';

export type PhotoResult =
  { ok: true; webp: Buffer } | { ok: false; error: PhotoError; cause?: unknown };

/**
 * Validates and normalizes an uploaded garment photo: size <= 5 MB, JPEG/PNG/WebP only
 * (declared and decoded), auto-rotated, metadata (EXIF/GPS) stripped, longest edge
 * <= 1200 px, re-encoded as WebP.
 */
export async function processPhoto(input: {
  type: string;
  size: number;
  bytes: () => Promise<ArrayBuffer>;
}): Promise<PhotoResult> {
  if (input.size > MAX_PHOTO_BYTES) return { ok: false, error: 'photoTooLarge' };
  const expected = ALLOWED_MIME.get(input.type);
  if (!expected) return { ok: false, error: 'photoType' };
  try {
    const buf = Buffer.from(await input.bytes());
    if (buf.length > MAX_PHOTO_BYTES) return { ok: false, error: 'photoTooLarge' };
    const image = sharp(buf, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' });
    const meta = await image.metadata();
    if (meta.format !== expected) return { ok: false, error: 'photoType' };
    // sharp drops all metadata unless withMetadata()/keepMetadata() is called.
    const webp = await image
      .rotate()
      .resize({
        width: MAX_PHOTO_EDGE,
        height: MAX_PHOTO_EDGE,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    return { ok: true, webp };
  } catch (err) {
    // Usually a corrupt image; the cause is returned so the caller can log a broken library.
    return { ok: false, error: 'photoUnreadable', cause: err };
  }
}
