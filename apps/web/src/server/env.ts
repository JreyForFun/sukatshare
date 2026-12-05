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
