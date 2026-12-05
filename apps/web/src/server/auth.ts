import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { rateLimitRepo, schema, type Db } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { authEnv } from './env';

const SESSION_DAYS = 7;
const DAY_S = 60 * 60 * 24;

function buildAuth(db: Db) {
  const env = authEnv();
  return betterAuth({
    appName: 'SukatShare',
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    user: {
      additionalFields: {
        // input: false -> clients can never set their own role or locale at sign-up.
        role: { type: 'string', input: false, required: false, defaultValue: 'seeker' },
        locale: { type: 'string', input: false, required: false, defaultValue: 'en' },
      },
    },
    session: { expiresIn: SESSION_DAYS * DAY_S, updateAge: DAY_S },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: env.AUTH_SIGNIN_MAX },
        '/sign-up/email': { window: 3600, max: env.AUTH_SIGNUP_MAX },
      },
      customStorage: { consume: (key, rule) => rateLimitRepo.consume(db, `ba:${key}`, rule) },
    },
    advanced: {
      useSecureCookies:
        process.env.NODE_ENV === 'production' && env.BETTER_AUTH_URL.startsWith('https'),
    },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof buildAuth>;

const globalForAuth = globalThis as unknown as { __sukatshareAuth?: Promise<Auth> };

/** Lazily-built Better Auth instance (needs the async DB handle). */
export function getAuth(): Promise<Auth> {
  globalForAuth.__sukatshareAuth ??= getDb()
    .then(buildAuth)
    .catch((err: unknown) => {
      globalForAuth.__sukatshareAuth = undefined;
      throw err;
    });
  return globalForAuth.__sukatshareAuth;
}
