/**
 * Captures the key screens into docs/screenshots/ (Pixel 7 viewport).
 * Needs a running app with demo data: `npm run db:seed`, then `npm run dev` (or start).
 *   node scripts/screenshots.mjs [baseUrl]
 * Uses the demo accounts (password from DEMO_PASSWORD, default "sukatshare-demo").
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';

const BASE = process.argv[2] ?? process.env.BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'sukatshare-demo';
const OUT = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

const SHOTS = [
  { account: null, name: '01-home', path: '/' },
  { account: null, name: '02-impact-public', path: '/impact' },
  { account: 'seeker', name: '03-seeker-home', path: '/me' },
  { account: 'seeker', name: '04-measure-start', path: '/me/measure' },
  { account: 'seeker', name: '05-my-measurements', path: '/me/measurements' },
  { account: 'seeker', name: '06-matches', path: '/me/matches' },
  { account: 'seeker', name: '07-match-detail', path: 'first-match' },
  { account: 'staff2', name: '08-hub-pickup', path: '/hub/pickup' },
  { account: 'staff2', name: '09-hub-inventory', path: '/hub/inventory' },
  { account: 'admin', name: '10-admin-dashboard', path: '/admin' },
  { account: 'admin', name: '11-admin-audit', path: '/admin/audit' },
];

async function signIn(page, account) {
  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel('Email').fill(`${account}@demo.sukatshare.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/me$/);
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const contexts = new Map();
  for (const shot of SHOTS) {
    const key = shot.account ?? 'anon';
    if (!contexts.has(key)) {
      const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'en-PH' });
      const page = await ctx.newPage();
      if (shot.account) await signIn(page, shot.account);
      contexts.set(key, page);
    }
    const page = contexts.get(key);
    if (shot.path === 'first-match') {
      await page.goto(`${BASE}/me/matches`);
      await page.locator('main ul li a[href^="/me/matches/"]').first().click();
      await page.waitForURL(/\/me\/matches\/[0-9a-f-]{36}$/);
    } else {
      await page.goto(`${BASE}${shot.path}`);
    }
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${OUT}${shot.name}.png`, fullPage: true });
    process.stdout.write(`saved ${shot.name}.png\n`);
  }
} finally {
  await browser.close();
}
