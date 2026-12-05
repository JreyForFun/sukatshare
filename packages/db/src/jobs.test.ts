import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbHandle } from './client';
import { impactSnapshot, manilaDay, pickupReminders, expireReservations } from './jobs';
import { impactRepo } from './repositories/index';
import { createTestDb } from './testing/index';

let h: DbHandle;
beforeAll(async () => {
  h = await createTestDb();
});
afterAll(async () => {
  await h.close();
});

describe('jobs', () => {
  it('uses the Manila calendar day', () => {
    expect(manilaDay(new Date('2026-12-05T15:59:00Z'))).toBe('2026-12-05');
    expect(manilaDay(new Date('2026-12-05T16:00:00Z'))).toBe('2026-12-06');
  });

  it('run cleanly on an empty database and write a snapshot', async () => {
    expect(await expireReservations(h.db)).toBe(0);
    expect(await pickupReminders(h.db)).toBe(0);
    const now = new Date('2026-12-05T02:00:00Z');
    expect(await impactSnapshot(h.db, now)).toBe('2026-12-05');
    expect(await impactRepo.latestSnapshot(h.db)).toMatchObject({
      day: '2026-12-05',
      data: { itemsReused: 0, kgDiverted: 0 },
    });
  });
});
