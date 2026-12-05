/**
 * Extra boot checks for real deployments (DEPLOY_ENV=production). e2e and CI also run
 * `next start` with NODE_ENV=production, so NODE_ENV alone cannot tell them apart.
 */
type Env = Readonly<Record<string, string | undefined>>;

const SECRET_NAMES = ['BETTER_AUTH_SECRET', 'PICKUP_CODE_SECRET', 'CRON_SECRET'] as const;
/** Known placeholder shapes from this repo's e2e/CI config and common examples. */
const TEST_MARKERS = /^(e2e|ci|test|dev|example)-|not-for-production|changeme/i;
const MIN_DISTINCT_CHARS = 10;
const MIN_DISTINCT_KEY_BYTES = 16;

export function isDeployed(env: Env): boolean {
  return env.DEPLOY_ENV === 'production';
}

function looksLikeTestValue(value: string): boolean {
  return TEST_MARKERS.test(value) || new Set(value).size < MIN_DISTINCT_CHARS;
}

function weakKey(base64: string): boolean {
  return new Set(Buffer.from(base64, 'base64')).size < MIN_DISTINCT_KEY_BYTES;
}

/** Problems that must stop a production boot; empty when fine or not deployed. */
export function deployProblems(env: Env): string[] {
  if (!isDeployed(env)) return [];
  const problems: string[] = [];
  if (env.E2E_FAKE_DETECTOR) problems.push('E2E_FAKE_DETECTOR must not be set in production');
  for (const name of SECRET_NAMES) {
    const value = env[name];
    if (value && looksLikeTestValue(value)) problems.push(`${name} looks like a test value`);
  }
  const key = env.MEASUREMENT_KEY_V1;
  if (key && weakKey(key)) problems.push('MEASUREMENT_KEY_V1 looks like a test value');
  // Without an explicit choice every visitor shares one rate-limit bucket ("direct").
  if (env.TRUST_PROXY === undefined) problems.push('TRUST_PROXY must be set explicitly (0 or 1)');
  return problems;
}
