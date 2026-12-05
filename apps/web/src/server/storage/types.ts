/** Object storage for processed garment photos (webp only). */
export interface PhotoStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Returns the bytes, or null when the object does not exist. */
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

/** Keys are server-generated: `<uuid>.webp`. Anything else is rejected before touching storage. */
export const PHOTO_KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

export function assertPhotoKey(key: string): void {
  if (!PHOTO_KEY_RE.test(key)) throw new Error('invalid photo key');
}
