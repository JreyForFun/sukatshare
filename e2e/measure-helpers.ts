import { expect, type Page } from '@playwright/test';

/** Runs the camera wizard with the fake detector up to the review step. */
export async function measureWithFakeDetector(page: Page): Promise<void> {
  await page.goto('/me/measure?detector=fake');
  await expect(page.getByText('Your photos stay on your phone')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Front photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Turn on camera' }).click();
  // Pose is good -> auto-capture after it is stable for 1.5 s.
  await expect(page.getByRole('heading', { name: 'Side photo' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Turn on camera' }).click();
  await expect(page.getByRole('heading', { name: 'Check your measurements' })).toBeVisible({
    timeout: 15_000,
  });
}
