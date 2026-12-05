import { logger } from '@/lib/logger';
import { getStorage, PHOTO_KEY_RE } from '@/server/storage';

export const dynamic = 'force-dynamic';

/** Serves processed garment photos (EXIF-stripped WebP). Keys are random UUIDs and immutable. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<Response> {
  const { key } = await params;
  if (!PHOTO_KEY_RE.test(key)) return new Response('Not found', { status: 404 });
  try {
    const body = await getStorage().get(key);
    if (!body) return new Response('Not found', { status: 404 });
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Security-Policy': "default-src 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch (err) {
    logger.error({ err }, 'photo read failed');
    return new Response('Unavailable', { status: 503 });
  }
}
