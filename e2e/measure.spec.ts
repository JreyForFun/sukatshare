import { expect, test, type Page } from '@playwright/test';
import { measureWithFakeDetector } from './measure-helpers';
import { onboardAdult, signUp, uniqueEmail } from './helpers';

async function newSeeker(page: Page): Promise<void> {
  await signUp(page, { name: 'Mara Measure', email: uniqueEmail('measure'), role: 'seeker' });
  await onboardAdult(page);
}

test('camera wizard (fake detector) -> review -> save -> values shown', async ({ page }) => {
  await newSeeker(page);
  await measureWithFakeDetector(page);

  const chest = page.getByLabel('Chest (cm)');
  await expect(chest).not.toHaveValue('');
  await expect(page.getByText(/about \d+(\.\d)?–\d+(\.\d)? cm/).first()).toBeVisible();
  await expect(page.getByLabel('Height (cm)')).toHaveValue('180');

  // Out-of-range edits are caught before saving.
  await page.getByLabel('Waist (cm)').fill('500');
  await page.getByRole('button', { name: 'Save measurements' }).click();
  await expect(page.getByText('Enter a value between 40 and 160 cm.')).toBeVisible();
  await page.getByLabel('Waist (cm)').fill('72');
  await page.getByRole('button', { name: 'Save measurements' }).click();

  await expect(page).toHaveURL(/\/me\/measurements\?saved=1$/);
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await expect(page.getByText('Photos and typed in')).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '72 cm' })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '180 cm' })).toBeVisible();
});

test('manual entry with a tape measure', async ({ page }) => {
  await newSeeker(page);
  await page.goto('/me/measure');
  await page.getByRole('link', { name: /type in measurements/ }).click();
  await expect(page).toHaveURL(/\/me\/measure\/manual$/);
  await expect(page.getByRole('img', { name: /where to measure Chest/ })).toBeVisible();
  const values: Record<string, string> = {
    'Height (cm)': '158',
    'Chest (cm)': '84',
    'Waist (cm)': '68',
    'Hips (cm)': '92',
    'Shoulder width (cm)': '38',
    'Arm length (cm)': '54',
    'Inseam (cm)': '72',
  };
  for (const [label, v] of Object.entries(values)) await page.getByLabel(label).fill(v);
  await page.getByRole('button', { name: 'Save measurements' }).click();
  await expect(page).toHaveURL(/\/me\/measurements\?saved=1$/);
  await expect(page.getByText('Typed in')).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '84 cm' })).toBeVisible();
});

test('the fake detector is ignored for donors and the page is seeker-only', async ({ page }) => {
  await signUp(page, { name: 'Dee Donor', email: uniqueEmail('donor-m'), role: 'donor' });
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/me/measure?detector=fake');
  await expect(page).toHaveURL(/\/forbidden$/);
});

test('the real on-device pose model loads from our own origin', async ({ page }) => {
  await newSeeker(page);
  await page.goto('/me/measure');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByLabel('Height (cm)').fill('165');
  await page.getByRole('button', { name: 'Next' }).click();
  // The camera button enables once MediaPipe (wasm + model) has initialised under our CSP.
  await expect(page.getByRole('button', { name: 'Turn on camera' })).toBeEnabled({
    timeout: 45_000,
  });
  await expect(page.getByText('Camera measuring isn’t available')).toHaveCount(0);
});
