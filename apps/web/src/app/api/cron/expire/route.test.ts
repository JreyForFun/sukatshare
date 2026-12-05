import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const jobs = vi.hoisted(() => ({
  expireReservations: vi.fn(async () => 2),
  pickupReminders: vi.fn(async () => 1),
}));
vi.mock('@sukatshare/db/jobs', () => jobs);
vi.mock('@/lib/db', () => ({ getDb: async () => ({}) }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

const { POST } = await import('./route');

const SECRET = 'unit-cron-secret-unit-cron-secret-0001';
const call = (authorization?: string) =>
  POST(
    new NextRequest('http://localhost/api/cron/expire', {
      method: 'POST',
      headers: authorization ? { authorization } : {},
    }),
  );

beforeEach(() => {
  process.env.CRON_SECRET = SECRET;
  jobs.expireReservations.mockClear();
  jobs.pickupReminders.mockClear();
});
afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe('POST /api/cron/expire', () => {
  it('runs both jobs with the same clock for the right bearer secret', async () => {
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ expired: 2, reminders: 1 });
    expect(res.headers.get('cache-control')).toBe('no-store');
    const [[, nowA]] = jobs.expireReservations.mock.calls as unknown as [[unknown, Date]];
    const [[, nowB]] = jobs.pickupReminders.mock.calls as unknown as [[unknown, Date]];
    expect(nowA).toBe(nowB);
  });

  it('refuses missing, wrong, or prefix-less secrets', async () => {
    for (const auth of [undefined, 'Bearer nope', SECRET, `Bearer ${SECRET}x`]) {
      expect((await call(auth)).status).toBe(401);
    }
    expect(jobs.expireReservations).not.toHaveBeenCalled();
  });

  it('fails closed when CRON_SECRET is unset or shorter than 32 characters', async () => {
    delete process.env.CRON_SECRET;
    expect((await call('Bearer ')).status).toBe(401);
    process.env.CRON_SECRET = 'short-secret';
    expect((await call('Bearer short-secret')).status).toBe(401);
  });

  it('returns a generic 500 when a job throws', async () => {
    jobs.expireReservations.mockRejectedValueOnce(new Error('db down: secret detail'));
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'failed' });
  });
});
