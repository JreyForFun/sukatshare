import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'correct-horse-battery';

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`;
}

export async function signUp(
  page: Page,
  opts: { name: string; email: string; role: 'seeker' | 'donor' },
): Promise<void> {
  await page.goto(`/sign-up?role=${opts.role}`);
  await page.getByLabel('Your name').fill(opts.name);
  await page.getByLabel('Email').fill(opts.email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
}

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
}

/** Completes onboarding as an adult seeker. */
export async function onboardAdult(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel('18 to 24').check();
  await page.getByLabel('Job interview').check();
  await page.getByLabel(/I agree to the privacy terms/).check();
  await page.getByLabel(/I agree that my body measurements/).check();
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await expect(page).toHaveURL(/\/me$/);
}

/** The form alert (excludes Next's empty route announcer, which also has role=alert). */
export function formAlert(page: Page) {
  return page
    .getByRole('alert')
    .filter({ hasNotText: /^$/ })
    .and(page.locator(':not(#__next-route-announcer__)'));
}
