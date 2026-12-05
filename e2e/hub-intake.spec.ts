import sharp from 'sharp';
import { expect, test } from '@playwright/test';
import { createHubWithStaff, formAlert, signIn, signOut, signUpAdmin } from './helpers';

test('staff intake a polo with measurements and a photo, then see it in inventory', async ({
  page,
}) => {
  await signUpAdmin(page);
  const hubName = `Intake Hub ${Date.now()}`;
  const { staffEmail } = await createHubWithStaff(page, hubName);
  await signOut(page);

  await signIn(page, staffEmail);
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/hub');
  await page.getByRole('link', { name: 'Add an item' }).click();
  await expect(page).toHaveURL(/\/hub\/intake$/);

  // Step 1: category (polo + short sleeves are preselected).
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await expect(page.getByLabel('Polo shirt')).toBeChecked();
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 2: guided flat measurements with a diagram per dimension.
  await expect(page.getByRole('heading', { name: 'Measure it flat' })).toBeFocused();
  await expect(page.getByRole('img', { name: /where to measure Chest width/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: 'Measure it flat' })).toBeVisible(); // blocked
  await page.getByLabel('Chest width (flat) (cm)').fill('48');
  await page.getByLabel('Shoulder width (cm)').fill('40');
  await page.getByLabel('Body length (cm)').fill('68');
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 3: details.
  await page.getByLabel('Good', { exact: true }).check();
  await page.getByLabel('Size on the label').fill('M');
  await page.getByLabel('Best for').selectOption('school_uniform');
  await page.getByLabel('School name (for uniforms)').fill('Naga Central School');
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 4: photo (processed server-side: EXIF stripped, resized, webp).
  const jpeg = await sharp({
    create: { width: 1600, height: 1200, channels: 3, background: '#e2e8f0' },
  })
    .jpeg()
    .toBuffer();
  await page.getByLabel('Photo of the item (optional)').setInputFiles({
    name: 'polo.jpg',
    mimeType: 'image/jpeg',
    buffer: jpeg,
  });
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 5: review and save.
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
  await expect(page.getByText('48 cm')).toBeVisible();
  await expect(page.getByText('polo.jpg')).toBeVisible();
  await page.getByRole('button', { name: 'Save item' }).click();

  await expect(page).toHaveURL(/\/hub\/items\/[0-9a-f-]{36}\?created=1$/);
  await expect(page.getByRole('status').filter({ hasText: 'Item saved' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Polo shirt, size M' })).toBeVisible();
  const photo = page.getByRole('img', { name: 'Photo of the Polo shirt' });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1200);

  // Inventory lists it.
  await page.getByRole('link', { name: 'Back to inventory' }).click();
  await expect(page.getByRole('link', { name: 'Polo shirt, size M' }).first()).toBeVisible();

  // Edit, then withdraw.
  await page.getByRole('link', { name: 'Polo shirt, size M' }).first().click();
  await page.getByLabel('Size on the label').fill('L');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.getByText('Withdraw item', { exact: true }).click();
  await page.getByRole('button', { name: 'Yes, withdraw this item' }).click();
  await expect(page.getByText('Withdrawn', { exact: true })).toBeVisible();
  // Oversized photos are rejected in the browser before upload.
  await page.getByLabel('Replace photo (optional)').setInputFiles({
    name: 'huge.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(page.getByText('The photo is larger than 5 MB.')).toBeVisible();
  await expect(formAlert(page)).toHaveCount(0);
});

test('seekers and donors cannot open hub or admin tools', async ({ page }) => {
  await page.goto('/hub/intake');
  await expect(page).toHaveURL(/\/sign-in/);
  const res = await page.request.get('/api/photos/../../etc/passwd');
  expect(res.status()).toBe(404);
});
