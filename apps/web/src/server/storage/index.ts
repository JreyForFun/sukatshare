import 'server-only';
import { storageEnv } from '../env';
import { localDiskStorage } from './local';
import { s3Storage } from './s3';
import type { PhotoStorage } from './types';

export { PHOTO_KEY_RE } from './types';
export type { PhotoStorage } from './types';

let cached: PhotoStorage | undefined;

export function getStorage(): PhotoStorage {
  if (cached) return cached;
  const env = storageEnv();
  cached =
    env.STORAGE_DRIVER === 's3'
      ? s3Storage({
          bucket: env.S3_BUCKET,
          region: env.S3_REGION,
          ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        })
      : localDiskStorage(env.UPLOAD_DIR);
  return cached;
}
