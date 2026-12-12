/**
 * Shrinks a garment photo in the browser before upload. Phone photos are often 3-8 MB, which
 * is slow on mobile data and over the 4.5 MB request limit of serverless hosts such as Vercel.
 * The server still re-encodes to 1200 px WebP and strips metadata; this only cuts transfer size.
 */
export const CLIENT_MAX_EDGE = 1600;
/** Smaller files are sent as they are. */
export const SHRINK_ABOVE_BYTES = 1024 * 1024;
const JPEG_QUALITY = 0.85;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Scales down (never up) so the longest edge is at most `maxEdge`, keeping the aspect ratio. */
export function fitWithin({ width, height }: Size, maxEdge: number): Size {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export const jpegName = (name: string): string =>
  `${name.replace(/\.[^./\\]+$/, '') || 'photo'}.jpg`;

async function encode(bitmap: ImageBitmap): Promise<Blob | null> {
  const size = fitWithin(bitmap, CLIENT_MAX_EDGE);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff'; // transparent PNG areas become white, not black
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY));
}

/**
 * A smaller JPEG copy of `file`, or `file` itself when it is already small, the browser can't
 * decode it, or shrinking would not help. Never throws: the server gives the precise error.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= SHRINK_ABOVE_BYTES || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
      const blob = await encode(bitmap);
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], jpegName(file.name), {
        type: 'image/jpeg',
        lastModified: file.lastModified,
      });
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}
