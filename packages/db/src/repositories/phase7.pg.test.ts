import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDb, type DbHandle } from '../client';
import { migrateDb } from '../migrate';
import { insertTestUser } from '../testing/index';
import { items, reservations } from '../schema/index';
import { hubsRepo, itemsRepo, reservationsRepo } from './index';

/**
 * Real concurrency (PGlite serializes transactions, so phase7.test.ts cannot prove the
 * locking). Runs only when PG_RACE_URL points at a disposable Postgres database.
 */
const URL = process.env.PG_RACE_URL;

describe.skipIf(!URL)('reservations under real concurrency (Postgres)', () => {
  let h: DbHandle;
  let hubId: string;
  beforeAll(async () => {
    h = await createDb({ driver: 'pg', url: URL });
    await migrateDb(h);
    hubId = (
      await hubsRepo.createHub(h.db, {
        name: `Race ${Date.now()}`,
        kind: 'school',
        address: 'a',
        city: 'c',
      })
    ).id;
  });
  afterAll(async () => {
    await h?.close();
  });

  const newItem = () =>
    itemsRepo.createItem(h.db, {
      hubId,
      category: 'polo',
      audience: 'school_uniform',
      sizeLabel: 'M',
      sleeve: 'short',
      condition: 'good',
      measurements: { chest_flat: 48, shoulder: 40, body_length: 68 },
    });
  const base = { pickupCodeHash: 'race', holdHours: 72, maxActive: 3 };

  it('lets exactly one of eight racing seekers win an item', async () => {
    const item = await newItem();
    const seekers = await Promise.all(Array.from({ length: 8 }, () => insertTestUser(h)));
    const results = await Promise.all(
      seekers.map((seekerId) =>
        reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.error === 'unavailable')).toBe(
      true,
    );
    const rows = await h.db.select().from(reservations).where(eq(reservations.itemId, item.id));
    expect(rows).toHaveLength(1);
  });

  it('caps one seeker reserving five items at once at three', async () => {
    const seekerId = await insertTestUser(h);
    const five = await Promise.all(Array.from({ length: 5 }, newItem));
    const results = await Promise.all(
      five.map((it) => reservationsRepo.reserve(h.db, { ...base, itemId: it.id, seekerId })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(results.filter((r) => !r.ok && r.error === 'limit')).toHaveLength(2);
    expect(await reservationsRepo.countActive(h.db, seekerId)).toBe(3);
  });

  it('keeps item and reservation consistent when cancel races collect', async () => {
    const seekerId = await insertTestUser(h);
    const staff = await insertTestUser(h, { role: 'hub_staff' });
    const item = await newItem();
    const res = await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId });
    if (!res.ok) throw new Error('reserve failed');
    const [cancelled, collected] = await Promise.all([
      reservationsRepo.cancel(h.db, res.reservation.id, seekerId),
      reservationsRepo.collect(h.db, res.reservation.id, staff, 'all'),
    ]);
    expect(Boolean(cancelled) !== Boolean(collected)).toBe(true); // exactly one wins
    const [row] = await h.db.select({ s: items.status }).from(items).where(eq(items.id, item.id));
    expect(row?.s).toBe(cancelled ? 'available' : 'collected');
  });

  it('frees an overdue item exactly once when expiry races a new reserve', async () => {
    const [a, b] = await Promise.all([insertTestUser(h), insertTestUser(h)]);
    const item = await newItem();
    const past = new Date(Date.now() - 100 * 3_600_000);
    await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: a, now: past });
    const [, res] = await Promise.all([
      reservationsRepo.expireAllDue(h.db),
      reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: b }),
    ]);
    expect(res.ok).toBe(true);
    const rows = await h.db.select().from(reservations).where(eq(reservations.itemId, item.id));
    expect(rows.map((r) => r.status).sort()).toEqual(['active', 'expired']);
    const [row] = await h.db.select({ s: items.status }).from(items).where(eq(items.id, item.id));
    expect(row?.s).toBe('reserved');
  });
});
