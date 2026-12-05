import { expect, test, type Request } from '@playwright/test';
import { onboardAdult, signUp, uniqueEmail } from './helpers';
import { measureWithFakeDetector } from './measure-helpers';

/** Magic bytes / markers of common image encodings (also inside multipart or base64). */
const IMAGE_MARKERS = [
  Buffer.from([0xff, 0xd8, 0xff]), // JPEG
  Buffer.from([0x89, 0x50, 0x4e, 0x47]), // PNG
  Buffer.from('RIFF'), // WebP container
  Buffer.from('data:image/'),
  Buffer.from('image/jpeg'),
  Buffer.from('image/png'),
  Buffer.from('image/webp'),
];
/** A measurement payload is a few hundred bytes; any image would be far larger. */
const MAX_BODY_BYTES = 16 * 1024;

test('measuring never uploads images', async ({ page, baseURL }) => {
  await signUp(page, { name: 'Pia Privacy', email: uniqueEmail('noupload'), role: 'seeker' });
  await onboardAdult(page);

  const sent: Request[] = [];
  page.on('request', (r) => sent.push(r));

  await measureWithFakeDetector(page);
  await page.getByRole('button', { name: 'Save measurements' }).click();
  await expect(page).toHaveURL(/\/me\/measurements\?saved=1$/);

  const origin = new URL(baseURL!).origin;
  expect(sent.length).toBeGreaterThan(0);
  for (const r of sent) {
    // Everything stays on our own origin (model + wasm are self-hosted).
    expect(new URL(r.url()).origin, r.url()).toBe(origin);
    const headers = await r.allHeaders();
    expect(headers['content-type'] ?? '', r.url()).not.toMatch(/^image\//);
    if (r.method() === 'GET') continue;
    const body = r.postDataBuffer() ?? Buffer.alloc(0);
    expect(body.length, `${r.method()} ${r.url()} body size`).toBeLessThan(MAX_BODY_BYTES);
    for (const marker of IMAGE_MARKERS) {
      expect(body.includes(marker), `${r.url()} contains ${marker.toString('hex')}`).toBe(false);
    }
  }
  // The save itself happened (a server-action POST carrying only numbers).
  expect(sent.some((r) => r.method() === 'POST' && r.url().includes('/me/measure'))).toBe(true);
});
