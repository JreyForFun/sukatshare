import { expect, test, type Page } from '@playwright/test';
import {
  createHubWithStaff,
  formAlert,
  onboardAdult,
  signIn,
  signOut,
  signUp,
  signUpAdmin,
  uniqueEmail,
} from './helpers';

/** Staff add an interview polo (flat chest 48, shoulder 40) without a photo. */
async function intakeInterviewPolo(page: Page): Promise<void> {
  await page.goto('/hub/intake');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Chest width (flat) (cm)').fill('48');
  await page.getByLabel('Shoulder width (cm)').fill('40');
  await page.getByLabel('Body length (cm)').fill('70');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Good', { exact: true }).check();
  await page.getByLabel('Size on the label').fill('M');
  await page.getByLabel('Best for').selectOption('interview');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Save item' }).click();
  await expect(page).toHaveURL(/\/hub\/items\/[0-9a-f-]{36}\?created=1$/);
}

/** Seeker with tape measurements that make the polo above a great fit. */
async function seekerWithMeasurements(page: Page, email: string): Promise<void> {
  await signUp(page, { name: 'Sam Seeker', email, role: 'seeker' });
  await onboardAdult(page);
  await page.goto('/me/measure/manual');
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
}

test('seeker reserves a match, staff hand it over with the code, seeker says it fits', async ({
  page,
}) => {
  await signUpAdmin(page);
  const hubName = `Pickup Hub ${Date.now()}`;
  const { staffEmail } = await createHubWithStaff(page, hubName);
  await signOut(page);

  await signIn(page, staffEmail);
  await expect(page).toHaveURL(/\/me$/);
  await intakeInterviewPolo(page);
  await signOut(page);

  const seekerEmail = uniqueEmail('seeker');
  await seekerWithMeasurements(page, seekerEmail);

  // Matches: filtered to this hub, explained, best first.
  await page.goto('/me/matches');
  await page.getByLabel('Hub').selectOption({ label: `${hubName} (Naga City)` });
  await page.getByRole('button', { name: 'Show' }).click();
  const card = page.getByRole('listitem').filter({ hasText: hubName });
  await expect(card).toContainText('Great fit');
  await expect(card).toContainText('Chest fits well.');
  await card.getByRole('link', { name: 'Polo shirt, size M' }).click();

  // Item detail and reserve.
  await expect(page.getByRole('heading', { name: 'Polo shirt, size M' })).toBeVisible();
  await expect(page.getByText('Shoulders fit well.')).toBeVisible();
  await page.getByRole('button', { name: 'Reserve this item' }).click();
  await expect(page).toHaveURL(/\/me\/reservations\?reserved=/);
  await expect(page.getByRole('status').filter({ hasText: 'Reserved!' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'QR code of your pickup code' })).toBeVisible();
  const code = (await page.locator('[data-pickup-code]').textContent())?.trim() ?? '';
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

  // The reserved item no longer shows up as a match.
  await page.goto('/me/matches');
  await expect(page.getByRole('listitem').filter({ hasText: hubName })).toHaveCount(0);
  await signOut(page);

  // Staff: wrong code, then the real one (typed lowercase with a dash), then hand over.
  await signIn(page, staffEmail);
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/hub');
  await page.getByRole('link', { name: 'Pickup' }).click();
  const waiting = page.getByRole('region', { name: 'Waiting for pickup' });
  // Waiting list shows a shortened name; the full name only after a code lookup.
  await expect(waiting.getByText('For Sam S.')).toBeVisible();
  await expect(waiting.getByText('Sam Seeker')).toHaveCount(0);
  await page.getByLabel('Pickup code').fill('AAAA');
  await page.getByRole('button', { name: 'Find reservation' }).click();
  await expect(page.getByText('Enter the 6-character code, for example K7M2QX.')).toBeVisible();
  await page.getByLabel('Pickup code').fill(`${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase());
  await page.getByRole('button', { name: 'Find reservation' }).click();
  await expect(page.getByRole('heading', { name: 'Reservation found' })).toBeFocused();
  await expect(
    page.getByRole('region', { name: 'Reservation found' }).getByText('For Sam Seeker'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Hand over item' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Item handed over.' })).toBeVisible();
  await expect(page.getByText('No items are waiting for pickup.')).toBeVisible();
  await signOut(page);

  // Seeker: "Did it fit?"
  await signIn(page, seekerEmail);
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/me/reservations');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(formAlert(page)).toBeVisible();
  await page.getByLabel('It fits').check();
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Thanks for telling us: It fits.')).toBeVisible();
});

test('a seeker without measurements is asked to measure first; staff tools stay closed', async ({
  page,
}) => {
  await signUp(page, { name: 'New Seeker', email: uniqueEmail('seeker'), role: 'seeker' });
  await onboardAdult(page);
  await page.goto('/me/matches');
  await expect(page.getByRole('heading', { name: 'Measure yourself first' })).toBeVisible();
  await page.goto('/me/reservations');
  await expect(page.getByText('You have no reservations yet.')).toBeVisible();
  await page.goto('/hub/pickup');
  await expect(page).not.toHaveURL(/\/hub\/pickup$/);
});
