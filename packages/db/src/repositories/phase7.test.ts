import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { DbHandle } from '../client';
import { createTestDb, insertTestUser } from '../testing/index';
import { hubsRepo, itemsRepo, matchingRepo, rateLimitRepo, reservationsRepo } from './index';
import { items, notifications, reservations } from '../schema/index';

let h: DbHandle;
let hubId: string;
beforeAll(async () => {
  h = await createTestDb();
  hubId = (
    await hubsRepo.createHub(h.db, { name: 'R hub', kind: 'school', address: 'a', city: 'c' })
  ).id;
});
afterAll(async () => {
  await h.close();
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

const base = { pickupCodeHash: 'hash-1', holdHours: 72, maxActive: 3 };
const itemStatus = async (id: string) =>
  (await h.db.select({ s: items.status }).from(items).where(eq(items.id, id)))[0]?.s;

describe('reserve', () => {
  it('reserves an available item and marks it reserved', async () => {
    const seeker = await insertTestUser(h);
    const item = await newItem();
    const res = await reservationsRepo.reserve(h.db, {
      ...base,
      itemId: item.id,
      seekerId: seeker,
    });
    expect(res.ok).toBe(true);
    expect(await itemStatus(item.id)).toBe('reserved');
    if (res.ok) {
      const hours =
        (res.reservation.expiresAt.getTime() - res.reservation.createdAt.getTime()) / 3.6e6;
      expect(hours).toBeCloseTo(72);
    }
    expect((await matchingRepo.listCandidates(h.db)).some((c) => c.id === item.id)).toBe(false);
  });

  it('lets exactly one of two racing seekers win', async () => {
    const [a, b] = [await insertTestUser(h), await insertTestUser(h)];
    const item = await newItem();
    const results = await Promise.all([
      reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: a }),
      reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: b }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, error: 'unavailable' });
    const active = await h.db.select().from(reservations).where(eq(reservations.itemId, item.id));
    expect(active).toHaveLength(1);
  });

  it('enforces the max active reservations per seeker', async () => {
    const seeker = await insertTestUser(h);
    for (let i = 0; i < 3; i++) {
      const it = await newItem();
      expect(
        (await reservationsRepo.reserve(h.db, { ...base, itemId: it.id, seekerId: seeker })).ok,
      ).toBe(true);
    }
    const fourth = await newItem();
    expect(
      await reservationsRepo.reserve(h.db, { ...base, itemId: fourth.id, seekerId: seeker }),
    ).toEqual({
      ok: false,
      error: 'limit',
    });
    expect(await reservationsRepo.countActive(h.db, seeker)).toBe(3);
  });

  it('treats overdue holds as expired (lazy expiry) and lets someone else reserve', async () => {
    const [a, b] = [await insertTestUser(h), await insertTestUser(h)];
    const item = await newItem();
    const past = new Date(Date.now() - 80 * 3.6e6);
    expect(
      (await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: a, now: past }))
        .ok,
    ).toBe(true);
    // Overdue hold: item matchable again, seeker A sees it as expired.
    expect((await matchingRepo.listCandidates(h.db)).some((c) => c.id === item.id)).toBe(true);
    expect((await reservationsRepo.listForSeeker(h.db, a))[0]?.status).toBe('expired');
    expect(await reservationsRepo.countActive(h.db, a)).toBe(0);
    const res = await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: b });
    expect(res.ok).toBe(true);
    const rows = await h.db.select().from(reservations).where(eq(reservations.itemId, item.id));
    expect(rows.map((r) => r.status).sort()).toEqual(['active', 'expired']);
  });

  it('refuses withdrawn items and items in inactive hubs', async () => {
    const seeker = await insertTestUser(h);
    const item = await newItem();
    await itemsRepo.withdrawItem(h.db, item.id, 'all');
    expect(
      (await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: seeker })).ok,
    ).toBe(false);
    const closed = await hubsRepo.createHub(h.db, {
      name: 'Closed',
      kind: 'school',
      address: 'a',
      city: 'c',
      active: false,
    });
    const other = await itemsRepo.createItem(h.db, {
      hubId: closed.id,
      category: 'pants',
      audience: 'workwear',
      sizeLabel: '30',
      sleeve: 'none',
      condition: 'good',
      measurements: { waist_flat: 38, hip_flat: 50, inseam: 76 },
    });
    expect(
      (await reservationsRepo.reserve(h.db, { ...base, itemId: other.id, seekerId: seeker })).ok,
    ).toBe(false);
    expect(await matchingRepo.getCandidate(h.db, other.id)).toBeUndefined();
  });
});

describe('pickup lifecycle', () => {
  it('accepts a caller-chosen id and lists active holds for the hub only', async () => {
    const seeker = await insertTestUser(h);
    const item = await newItem();
    const id = '11111111-2222-4333-8444-555555555555';
    const res = await reservationsRepo.reserve(h.db, {
      ...base,
      id,
      itemId: item.id,
      seekerId: seeker,
    });
    expect(res.ok && res.reservation.id).toBe(id);
    expect(
      (await reservationsRepo.listForHub(h.db, { hubIds: [hubId] })).map((r) => r.id),
    ).toContain(id);
    expect(await reservationsRepo.listForHub(h.db, { hubIds: [] })).toEqual([]);
  });

  it('finds by code hash in scope, collects, notifies and accepts feedback once', async () => {
    const seeker = await insertTestUser(h);
    const staff = await insertTestUser(h, { role: 'hub_staff' });
    const item = await newItem();
    const res = await reservationsRepo.reserve(h.db, {
      ...base,
      pickupCodeHash: 'code-xyz',
      itemId: item.id,
      seekerId: seeker,
    });
    if (!res.ok) throw new Error('reserve failed');
    expect(await reservationsRepo.findForPickup(h.db, 'code-xyz', { hubIds: [] })).toEqual([]);
    expect(
      await reservationsRepo.findForPickup(h.db, 'code-xyz', {
        hubIds: ['00000000-0000-4000-8000-000000000000'],
      }),
    ).toEqual([]);
    const found = await reservationsRepo.findForPickup(h.db, 'code-xyz', { hubIds: [hubId] });
    expect(found.map((f) => f.id)).toEqual([res.reservation.id]);

    expect(
      await reservationsRepo.submitFeedback(h.db, res.reservation.id, seeker, { result: 'fits' }),
    ).toBe(false);
    expect(
      await reservationsRepo.collect(h.db, res.reservation.id, staff, { hubIds: [] }),
    ).toBeUndefined();
    const done = await reservationsRepo.collect(h.db, res.reservation.id, staff, {
      hubIds: [hubId],
    });
    expect(done?.status).toBe('collected');
    expect(await itemStatus(item.id)).toBe('collected');
    expect(await reservationsRepo.collect(h.db, res.reservation.id, staff, 'all')).toBeUndefined();
    const notes = await h.db.select().from(notifications).where(eq(notifications.userId, seeker));
    expect(notes.map((n) => n.kind)).toContain('pickup.collected');

    const other = await insertTestUser(h);
    expect(
      await reservationsRepo.submitFeedback(h.db, res.reservation.id, other, { result: 'fits' }),
    ).toBe(false);
    expect(
      await reservationsRepo.submitFeedback(h.db, res.reservation.id, seeker, {
        result: 'too_big',
        comment: 'long sleeves',
      }),
    ).toBe(true);
    expect(
      await reservationsRepo.submitFeedback(h.db, res.reservation.id, seeker, { result: 'fits' }),
    ).toBe(false);
    expect((await reservationsRepo.listForSeeker(h.db, seeker))[0]?.feedback).toBe('too_big');
  });

  it('cancels (owner only) and marks no-shows (staff in scope), freeing the item', async () => {
    const seeker = await insertTestUser(h);
    const item = await newItem();
    const r1 = await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: seeker });
    if (!r1.ok) throw new Error('reserve failed');
    expect(await reservationsRepo.cancel(h.db, r1.reservation.id, 'someone-else')).toBeUndefined();
    expect((await reservationsRepo.cancel(h.db, r1.reservation.id, seeker))?.status).toBe(
      'cancelled',
    );
    expect(await itemStatus(item.id)).toBe('available');

    const r2 = await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: seeker });
    if (!r2.ok) throw new Error('reserve failed');
    const scope = { hubIds: [hubId] };
    // Hold not over yet: staff cannot end it early.
    expect(await reservationsRepo.markNoShow(h.db, r2.reservation.id, scope)).toBeUndefined();
    const later = new Date(Date.now() + 73 * 3.6e6);
    expect(
      await reservationsRepo.markNoShow(h.db, r2.reservation.id, { hubIds: [] }, later),
    ).toBeUndefined();
    expect((await reservationsRepo.markNoShow(h.db, r2.reservation.id, scope, later))?.status).toBe(
      'no_show',
    );
    expect(await itemStatus(item.id)).toBe('available');
    const notes = await h.db.select().from(notifications).where(eq(notifications.userId, seeker));
    expect(notes.map((n) => n.kind)).toContain('reservation.no_show');
  });

  it('expireDue frees items whose holds ran out', async () => {
    const seeker = await insertTestUser(h);
    const item = await newItem();
    const past = new Date(Date.now() - 100 * 3.6e6);
    await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: seeker, now: past });
    expect(await itemStatus(item.id)).toBe('reserved');
    expect(await reservationsRepo.expireDue(h.db)).toBeGreaterThanOrEqual(1);
    expect(await itemStatus(item.id)).toBe('available');
  });
});

describe('rate limit peek', () => {
  it('reports exhaustion without consuming budget', async () => {
    const rule = { window: 3600, max: 2 };
    expect(await rateLimitRepo.isExhausted(h.db, 'peek', rule)).toBe(false);
    await rateLimitRepo.consume(h.db, 'peek', rule);
    expect(await rateLimitRepo.isExhausted(h.db, 'peek', rule)).toBe(false);
    await rateLimitRepo.consume(h.db, 'peek', rule);
    expect(await rateLimitRepo.isExhausted(h.db, 'peek', rule)).toBe(true);
    expect(await rateLimitRepo.isExhausted(h.db, 'peek', rule)).toBe(true);
  });
});
