import { expect, test } from '@playwright/test';
import { createHubWithStaff, formAlert, signUpAdmin } from './helpers';

test('admin sees impact dashboard, edits impact settings and reads the audit log', async ({
  page,
}) => {
  await signUpAdmin(page);
  const hubName = `Impact Hub ${Date.now()}`;
  await createHubWithStaff(page, hubName);

  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Admin', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Impact', level: 2 })).toBeVisible();
  await expect(page.getByText('Clothes reused')).toBeVisible();
  await expect(page.getByRole('figure', { name: 'Items handed over by category' })).toBeVisible();
  await page.getByLabel('Period').selectOption('30');
  await page.getByLabel('Hub', { exact: true }).selectOption({ label: hubName });
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page).toHaveURL(/period=30/);
  await expect(page.getByLabel('Period')).toHaveValue('30');

  // Impact settings: invalid value is rejected, a valid one is saved.
  await page.getByRole('link', { name: /Impact settings/ }).click();
  await expect(page.getByRole('heading', { name: 'Impact settings', level: 1 })).toBeVisible();
  const polo = page.getByRole('group', { name: 'Polo shirt' });
  await polo.getByLabel('Average weight (kg)').fill('0');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(formAlert(page)).toBeVisible();
  await page
    .getByRole('group', { name: 'Polo shirt' })
    .getByLabel('Average weight (kg)')
    .fill('0.25');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();

  // Audit log lists the admin's actions.
  await page.goto('/admin/audit');
  await expect(page.getByRole('heading', { name: 'Audit log' })).toBeVisible();
  const table = page.getByRole('table', { name: 'Audit log' });
  await expect(table.getByText('impact.settings').first()).toBeVisible();
  await expect(table.getByText('hub.create').first()).toBeVisible();
});

test('public impact page shows estimates; notifications page works; admin pages stay closed', async ({
  page,
}) => {
  await page.goto('/impact');
  await expect(page.getByRole('heading', { name: 'Impact', level: 1 })).toBeVisible();
  await expect(page.getByText('Estimate').first()).toBeVisible();
  await page.goto('/admin');
  await expect(page).not.toHaveURL(/\/admin$/);
  await page.goto('/me/notifications');
  await expect(page).not.toHaveURL(/\/me\/notifications$/);
});

test('cron endpoint is POST-only and needs the secret', async ({ request }) => {
  expect((await request.get('/api/cron/expire')).status()).toBe(405);
  expect((await request.post('/api/cron/expire')).status()).toBe(401);
  expect(
    (
      await request.post('/api/cron/expire', {
        headers: { Authorization: 'Bearer wrong-secret' },
      })
    ).status(),
  ).toBe(401);
  const ok = await request.post('/api/cron/expire', {
    headers: { Authorization: 'Bearer e2e-cron-secret-e2e-cron-secret-0001' },
  });
  expect(ok.status()).toBe(200);
  const body = (await ok.json()) as { expired: number; reminders: number };
  expect(typeof body.expired).toBe('number');
  expect(typeof body.reminders).toBe('number');
});
