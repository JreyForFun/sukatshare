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

/** Signs up a fresh account and promotes it to admin. Leaves the admin signed in. */
export async function signUpAdmin(page: Page): Promise<string> {
  const email = uniqueEmail('admin');
  await signUp(page, { name: 'Ada Admin', email, role: 'donor' });
  await expect(page).toHaveURL(/\/me$/);
  const { setRoleByEmail } = await import('./db');
  await setRoleByEmail(email, 'admin');
  return email;
}

/** As a signed-in admin: creates a hub and a staff account for it. */
export async function createHubWithStaff(
  page: Page,
  hubName: string,
): Promise<{ staffEmail: string; hubUrl: string }> {
  await page.goto('/admin/hubs/new');
  await page.getByLabel('Hub name').fill(hubName);
  await page.getByLabel('Type of hub').selectOption('school');
  await page.getByLabel('Street address').fill('12 Rizal St');
  await page.getByLabel('City or municipality').fill('Naga City');
  await page.getByLabel('Opening hours').fill('Mon–Fri, 8 am–4 pm');
  await page.getByRole('button', { name: 'Create hub' }).click();
  await expect(page).toHaveURL(/\/admin\/hubs\/[0-9a-f-]{36}$/);
  const hubUrl = page.url();

  const staffEmail = uniqueEmail('staff');
  await page.getByLabel('Full name').fill('Sam Staff');
  await page.getByLabel('Email', { exact: true }).fill(staffEmail);
  await page.getByLabel('Temporary password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create staff account' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Staff account created' })).toBeVisible();
  await expect(page.getByText(staffEmail)).toBeVisible();
  return { staffEmail, hubUrl };
}
