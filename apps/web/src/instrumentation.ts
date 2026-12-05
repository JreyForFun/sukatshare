/** Fails fast at server start when required secrets are missing, malformed or test values. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { authEnv, measurementEnv, pickupEnv } = await import('./server/env');
  authEnv();
  measurementEnv();
  pickupEnv();
  const { deployProblems } = await import('./server/deploy-guard');
  const problems = deployProblems(process.env);
  if (problems.length) throw new Error(`Unsafe production config: ${problems.join('; ')}`);
}
