import 'server-only';
import { z } from 'zod';

const base64Key = z
  .string()
  .refine((s) => Buffer.from(s, 'base64').length === 32, 'must be base64 of exactly 32 bytes');

const authEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.url(),
  AUTH_SIGNIN_MAX: z.coerce.number().int().positive().default(5),
  AUTH_SIGNUP_MAX: z.coerce.number().int().positive().default(10),
  TRUST_PROXY: z.enum(['0', '1']).default('0'),
});

const measurementEnvSchema = z.object({ MEASUREMENT_KEY_V1: base64Key });

const pickupEnvSchema = z.object({
  PICKUP_CODE_SECRET: z.string().min(32, 'PICKUP_CODE_SECRET must be at least 32 characters'),
});

let pickupEnvCache: z.infer<typeof pickupEnvSchema> | undefined;
export function pickupEnv(): z.infer<typeof pickupEnvSchema> {
  pickupEnvCache ??= parse(pickupEnvSchema, 'pickup');
  return pickupEnvCache;
}

function parse<T extends z.ZodType>(schema: T, name: string): z.infer<T> {
  const r = schema.safeParse(process.env);
  if (!r.success) {
    const detail = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid ${name} environment: ${detail}`);
  }
  return r.data;
}

let authEnvCache: z.infer<typeof authEnvSchema> | undefined;
export function authEnv(): z.infer<typeof authEnvSchema> {
  authEnvCache ??= parse(authEnvSchema, 'auth');
  return authEnvCache;
}

let measurementEnvCache: z.infer<typeof measurementEnvSchema> | undefined;
export function measurementEnv(): z.infer<typeof measurementEnvSchema> {
  measurementEnvCache ??= parse(measurementEnvSchema, 'measurement');
  return measurementEnvCache;
}

const storageEnvSchema = z.discriminatedUnion('STORAGE_DRIVER', [
  z.object({
    STORAGE_DRIVER: z.literal('local'),
    UPLOAD_DIR: z.string().min(1).default('.data/uploads'),
  }),
  z.object({
    STORAGE_DRIVER: z.literal('s3'),
    S3_BUCKET: z.string().min(1),
    S3_REGION: z.string().min(1).default('auto'),
    S3_ENDPOINT: z
      .url()
      .optional()
      .or(z.literal('').transform(() => undefined)),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
  }),
]);
export type StorageEnv = z.infer<typeof storageEnvSchema>;

let storageEnvCache: StorageEnv | undefined;
export function storageEnv(): StorageEnv {
  storageEnvCache ??= parse(
    z.preprocess((env) => {
      const e = typeof env === 'object' && env !== null ? { ...env } : {};
      const driver = (e as { STORAGE_DRIVER?: unknown }).STORAGE_DRIVER;
      return { ...e, STORAGE_DRIVER: driver ? driver : 'local' };
    }, storageEnvSchema),
    'storage',
  );
  return storageEnvCache;
}
