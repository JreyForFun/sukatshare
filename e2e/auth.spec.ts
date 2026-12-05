import { expect, test } from '@playwright/test';
import { formAlert, PASSWORD, signIn, signOut, signUp, uniqueEmail } from './helpers';

test.describe('auth, onboarding and role guards', () => {
  test('a minor seeker signs up, completes guardian consent, signs out and back in', async ({
    page,
  }) => {
    const email = uniqueEmail('minor');
    await signUp(page, { name: 'Juan Dela Cruz', email, role: 'seeker' });
    await expect(page).toHaveURL(/\/onboarding$/);

    await page.getByLabel('13 to 17').check();
    await page.getByLabel('School uniform').check();
    await expect(page.getByRole('heading', { name: 'Parent or guardian' })).toBeVisible();

    // Submitting without guardian details or consent shows accessible errors.
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await expect(formAlert(page)).toContainText('Please fix the highlighted fields.');
    await expect(
      page.getByText('A parent or guardian must agree before you continue.'),
    ).toBeVisible();

    await page.getByLabel('13 to 17').check();
    await page.getByLabel('School uniform').check();
    await page.getByLabel('Parent or guardian’s name').fill('Maria Dela Cruz');
    await page.getByLabel('Parent or guardian’s phone or email').fill('0917 555 0101');
    await page.getByLabel(/I am the parent or guardian/).check();
    await page.getByLabel(/I agree to the privacy terms/).check();
    await page.getByLabel(/I agree that my body measurements/).check();
    await page.getByRole('button', { name: 'Save and continue' }).click();

    await expect(page).toHaveURL(/\/me$/);
    await expect(page.getByRole('heading', { name: 'Hi, Juan Dela Cruz' })).toBeVisible();

    await signOut(page);
    await signIn(page, email);
    await expect(page).toHaveURL(/\/me$/);
    await expect(page.getByRole('heading', { name: 'Hi, Juan Dela Cruz' })).toBeVisible();
  });

  test('wrong password shows a generic error', async ({ page }) => {
    const email = uniqueEmail('wrongpw');
    await signUp(page, { name: 'Ana', email, role: 'donor' });
    await expect(page).toHaveURL(/\/me$/);
    await signOut(page);
    await signIn(page, email, `${PASSWORD}-nope`);
    await expect(formAlert(page)).toHaveText('Email or password is incorrect.');
  });

  test('signed-out users are sent to sign in, and seekers cannot open the hub', async ({
    page,
  }) => {
    await page.goto('/hub');
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fhub$/);

    await signUp(page, { name: 'Seeker Guard', email: uniqueEmail('guard'), role: 'seeker' });
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.goto('/hub');
    await expect(page).toHaveURL(/\/forbidden$/);
    await expect(page.getByRole('heading', { name: 'You can’t open this page' })).toBeVisible();
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/forbidden$/);
  });

  test('a donor cannot open seeker onboarding', async ({ page }) => {
    await signUp(page, { name: 'Donor Guard', email: uniqueEmail('donor'), role: 'donor' });
    await expect(page).toHaveURL(/\/me$/);
    await page.goto('/onboarding');
    await expect(page).toHaveURL(/\/forbidden$/);
  });

  test('users can export and delete their data', async ({ page }) => {
    const email = uniqueEmail('privacy');
    await signUp(page, { name: 'Privacy Tester', email, role: 'donor' });
    await expect(page).toHaveURL(/\/me$/);

    const res = await page.request.get('/api/me/export');
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.user.email).toBe(email);
    expect(JSON.stringify(data)).not.toContain('password');

    await page.goto('/privacy');
    await page.getByLabel(/Type your email/).fill('someone-else@example.test');
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await expect(page.getByText('That doesn’t match your account email.')).toBeVisible();

    await page.getByLabel(/Type your email/).fill(email);
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await expect(page).toHaveURL(/\/\?deleted=1$/);
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();

    await signIn(page, email);
    await expect(formAlert(page)).toHaveText('Email or password is incorrect.');
  });

  test('the export endpoint requires a session', async ({ request }) => {
    const res = await request.get('/api/me/export');
    expect(res.status()).toBe(401);
  });

  test('raw Better Auth sign-in and sign-up endpoints are not exposed', async ({ request }) => {
    const body = { email: 'x@example.test', password: 'whatever-123' };
    expect((await request.post('/api/auth/sign-in/email', { data: body })).status()).toBe(404);
    expect(
      (await request.post('/api/auth/sign-up/email', { data: { ...body, name: 'x' } })).status(),
    ).toBe(404);
    expect((await request.get('/api/auth/get-session')).status()).toBe(200);
  });
});
