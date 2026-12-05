import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;
const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  'postgres://sukatshare:sukatshare_dev@localhost:5433/sukatshare_e2e';

/** Test-only values. Never reuse them outside e2e. */
const e2eEnv: Record<string, string> = {
  DB_DRIVER: 'pg',
  DATABASE_URL: E2E_DATABASE_URL,
  BETTER_AUTH_SECRET: 'e2e-only-secret-not-for-production-0000000000',
  BETTER_AUTH_URL: BASE_URL,
  MEASUREMENT_KEY_V1: Buffer.alloc(32, 7).toString('base64'),
  PICKUP_CODE_SECRET: 'e2e-pickup-secret-e2e-pickup-secret-0001',
  CRON_SECRET: 'e2e-cron-secret-e2e-cron-secret-0001',
  STORAGE_DRIVER: 'local',
  UPLOAD_DIR: '../../.data/e2e-uploads',
  AUTH_SIGNIN_MAX: '50',
  AUTH_SIGNUP_MAX: '200',
  LOG_LEVEL: 'warn',
  E2E_FAKE_DETECTOR: '1',
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 60_000,
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        ...devices['Pixel 7'],
        permissions: ['camera'],
        // Chromium's built-in fake camera; the fake pose detector ignores its pixels.
        launchOptions: {
          args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
        },
      },
    },
  ],
  webServer: {
    // Requires a prior `npm run build`.
    command: `npm run start --workspace @sukatshare/web -- --port ${PORT}`,
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: e2eEnv,
  },
});
