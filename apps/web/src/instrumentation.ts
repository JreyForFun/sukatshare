/** Fails fast at server start when required secrets are missing or malformed. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { authEnv, measurementEnv, pickupEnv } = await import('./server/env');
  authEnv();
  measurementEnv();
  pickupEnv();
}
