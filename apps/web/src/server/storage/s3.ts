import type * as S3Sdk from '@aws-sdk/client-s3';
import { assertPhotoKey, type PhotoStorage } from './types';

type Sdk = typeof S3Sdk;
interface Client {
  sdk: Sdk;
  client: InstanceType<Sdk['S3Client']>;
}

export interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
}

/** S3-compatible storage (AWS S3, Cloudflare R2, MinIO). The SDK is loaded lazily. */
export function s3Storage(config: S3Config): PhotoStorage {
  let cached: Promise<Client> | undefined;
  const getClient = (): Promise<Client> => {
    cached ??= import('@aws-sdk/client-s3')
      .then((sdk) => ({
        sdk,
        client: new sdk.S3Client({
          region: config.region,
          ...(config.endpoint ? { endpoint: config.endpoint, forcePathStyle: true } : {}),
          credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
        }),
      }))
      .catch((err: unknown) => {
        cached = undefined; // retry the import next time
        throw err;
      });
    return cached;
  };
  return {
    async put(key, body, contentType) {
      assertPhotoKey(key);
      const { sdk, client } = await getClient();
      await client.send(
        new sdk.PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
    },
    async get(key) {
      assertPhotoKey(key);
      const { sdk, client } = await getClient();
      try {
        const res = await client.send(
          new sdk.GetObjectCommand({ Bucket: config.bucket, Key: key }),
        );
        if (!res.Body) return null;
        return Buffer.from(await res.Body.transformToByteArray());
      } catch (err) {
        if (err instanceof sdk.NoSuchKey) return null;
        throw err;
      }
    },
    async delete(key) {
      assertPhotoKey(key);
      const { sdk, client } = await getClient();
      await client.send(new sdk.DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
    },
  };
}
