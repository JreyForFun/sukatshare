import Image from 'next/image';

/** Garment photo served by /api/photos (already resized WebP, so no re-optimization). */
export function ItemPhoto({
  photoKey,
  alt,
  size,
}: {
  photoKey: string;
  alt: string;
  size: number;
}) {
  return (
    <Image
      src={`/api/photos/${photoKey}`}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      className="rounded-lg bg-surface-muted object-cover"
      style={{ width: size, height: size }}
    />
  );
}
