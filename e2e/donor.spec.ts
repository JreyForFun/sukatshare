import { expect, test } from '@playwright/test';
import { createHubWithStaff, signIn, signOut, signUp, signUpAdmin, uniqueEmail } from './helpers';

test('a donor pledges to a hub and staff mark it received', async ({ page }) => {
  await signUpAdmin(page);
  const hubName = `Donor Hub ${Date.now()}`;
  const { staffEmail } = await createHubWithStaff(page, hubName);
  await signOut(page);

  await signUp(page, { name: 'Dina Donor', email: uniqueEmail('donor'), role: 'donor' });
  await expect(page).toHaveURL(/\/me$/);
  await page.getByRole('link', { name: 'Pledge a donation' }).click();
  await expect(page).toHaveURL(/\/donate$/);

  await page.getByRole('button', { name: 'Pledge donation' }).click();
  await expect(page.getByText('This is required.').first()).toBeVisible();

  await page.getByLabel('Hub').selectOption({ label: `${hubName} (Naga City)` });
  await page.getByLabel('What are you donating?').fill('3 white school polos, size M');
  await page.getByLabel('About how many items?').fill('3');
  await page.getByRole('button', { name: 'Pledge donation' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Thank you!' })).toBeVisible();
  const pledge = page.getByRole('listitem').filter({ hasText: '3 white school polos' });
  await expect(pledge).toContainText('Pledged');
  await signOut(page);

  await signIn(page, staffEmail);
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/hub/donations');
  const row = page.getByRole('listitem').filter({ hasText: '3 white school polos' });
  await expect(row).toContainText(hubName);
  await row.getByRole('button', { name: 'Mark received' }).click();
  await expect(row).toContainText('Received');

  // The intake wizard offers the received pledge to link items to.
  await page.goto('/hub/intake');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Chest width (flat) (cm)').fill('48');
  await page.getByLabel('Shoulder width (cm)').fill('40');
  await page.getByLabel('Body length (cm)').fill('68');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByLabel('From a donor pledge (optional)')).toContainText(
    '3 white school polos',
  );
});
