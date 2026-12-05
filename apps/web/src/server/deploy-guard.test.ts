import { describe, expect, it } from 'vitest';
import { deployProblems, isDeployed } from './deploy-guard';

const strong = {
  DEPLOY_ENV: 'production',
  BETTER_AUTH_SECRET: 'q8Zr2LwX9vT4mN7pK1sD6fG3hJ5aB0cE',
  PICKUP_CODE_SECRET: 'Yt5Ui8Op2As4Df6Gh9Jk1Lz3Xc7Vb0Nm',
  CRON_SECRET: 'Pw3Er6Ty9Ui2Op5As8Df1Gh4Jk7Lz0Xc',
  MEASUREMENT_KEY_V1: Buffer.from(Array.from({ length: 32 }, (_, i) => i * 7 + 3)).toString(
    'base64',
  ),
  TRUST_PROXY: '1',
};

describe('deploy guard', () => {
  it('only applies when DEPLOY_ENV=production', () => {
    expect(isDeployed({})).toBe(false);
    expect(isDeployed({ DEPLOY_ENV: 'staging' })).toBe(false);
    expect(deployProblems({ E2E_FAKE_DETECTOR: '1', CRON_SECRET: 'e2e' })).toEqual([]);
  });

  it('accepts strong secrets in production', () => {
    expect(deployProblems(strong)).toEqual([]);
  });

  it('refuses the fake detector and test-looking secrets in production', () => {
    const problems = deployProblems({
      ...strong,
      E2E_FAKE_DETECTOR: '1',
      BETTER_AUTH_SECRET: 'e2e-only-secret-not-for-production-0000000000',
      CRON_SECRET: 'ci-cron-secret-ci-cron-secret-ci-0001',
    });
    expect(problems).toEqual([
      'E2E_FAKE_DETECTOR must not be set in production',
      'BETTER_AUTH_SECRET looks like a test value',
      'CRON_SECRET looks like a test value',
    ]);
  });

  it('flags low-variety secrets such as repeated characters', () => {
    expect(deployProblems({ ...strong, PICKUP_CODE_SECRET: 'a'.repeat(40) })).toEqual([
      'PICKUP_CODE_SECRET looks like a test value',
    ]);
  });

  it('rejects an all-same measurement key and a missing TRUST_PROXY', () => {
    const { TRUST_PROXY: _unused, ...noProxy } = strong;
    expect(
      deployProblems({ ...noProxy, MEASUREMENT_KEY_V1: Buffer.alloc(32, 0).toString('base64') }),
    ).toEqual([
      'MEASUREMENT_KEY_V1 looks like a test value',
      'TRUST_PROXY must be set explicitly (0 or 1)',
    ]);
  });

  it('does not flag real secrets that merely contain words like dev or test', () => {
    expect(deployProblems({ ...strong, CRON_SECRET: 'Xk9devQ2mTestZ7pL4wR8nB1vC6yH3jF5' })).toEqual(
      [],
    );
  });
});
