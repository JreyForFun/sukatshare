import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_IMPACT_SETTINGS, summarizeImpact } from '@sukatshare/shared';
import type { DbHandle } from '../client';
import { createTestDb, insertTestUser } from '../testing/index';
import { notifications } from '../schema/index';
import { hubsRepo, impactRepo, itemsRepo, notificationsRepo, reservationsRepo } from './index';

let h: DbHandle;
let hubA: string;
let hubB: string;
let staff: string;
beforeAll(async () => {
  h = await createTestDb();
  hubA = (
    await hubsRepo.createHub(h.db, { name: 'Alpha', kind: 'school', address: 'a', city: 'c' })
  ).id;
  hubB = (
    await hubsRepo.createHub(h.db, { name: 'Beta', kind: 'barangay', address: 'b', city: 'c' })
  ).id;
  staff = await insertTestUser(h, { role: 'hub_staff' });
});
afterAll(async () => {
  await h.close();
});

const base = { pickupCodeHash: 'x', holdHours: 72, maxActive: 3 };
async function reserveItem(hubId: string, category: 'polo' | 'pants', seekerId: string) {
  const item = await itemsRepo.createItem(h.db, {
    hubId,
    category,
    audience: 'workwear',
    sizeLabel: 'M',
    sleeve: category === 'pants' ? 'none' : 'short',
    condition: 'good',
    measurements:
      category === 'pants'
        ? { waist_flat: 40, hip_flat: 50, inseam: 76 }
        : { chest_flat: 50, shoulder: 42, body_length: 70 },
  });
  const r = await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId });
  if (!r.ok) throw new Error('reserve failed');
  return r.reservation.id;
}

describe('impact', () => {
  it('counts collected items, conversions and fit feedback per hub and month', async () => {
    const s1 = await insertTestUser(h);
    const s2 = await insertTestUser(h);
    const a1 = await reserveItem(hubA, 'polo', s1);
    const a2 = await reserveItem(hubA, 'pants', s1);
    const b1 = await reserveItem(hubB, 'polo', s2);
    await reserveItem(hubB, 'polo', s2); // stays active
    for (const id of [a1, a2, b1]) await reservationsRepo.collect(h.db, id, staff, 'all');
    await reservationsRepo.submitFeedback(h.db, a1, s1, { result: 'fits' });
    await reservationsRepo.submitFeedback(h.db, a2, s1, { result: 'too_big' });

    const all = await impactRepo.impactCounts(h.db);
    expect(all.collectedByCategory).toEqual({ polo: 2, pants: 1 });
    expect(all).toMatchObject({
      reservationsCreated: 4,
      reservationsCollected: 3,
      feedbackTotal: 2,
      feedbackFits: 1,
    });
    expect(all.byHub.map((x) => [x.hubName, x.collected])).toEqual([
      ['Alpha', 2],
      ['Beta', 1],
    ]);
    expect(all.monthly).toHaveLength(1);
    expect(all.monthly[0]?.collected).toBe(3);
    expect(summarizeImpact(all).conversionRate).toBe(0.75);

    const onlyB = await impactRepo.impactCounts(h.db, { hubId: hubB });
    expect(onlyB).toMatchObject({
      reservationsCreated: 2,
      reservationsCollected: 1,
      feedbackTotal: 0,
    });
    const future = await impactRepo.impactCounts(h.db, { since: new Date(Date.now() + 3.6e6) });
    expect(future.reservationsCollected).toBe(0);
  });

  it('falls back to default estimates and saves admin edits', async () => {
    expect(await impactRepo.getSettings(h.db)).toEqual(DEFAULT_IMPACT_SETTINGS);
    await impactRepo.saveSettings(h.db, {
      ...DEFAULT_IMPACT_SETTINGS,
      polo: { avgWeightKg: 0.3, avgNewPricePhp: 380 },
    });
    expect((await impactRepo.getSettings(h.db)).polo).toEqual({
      avgWeightKg: 0.3,
      avgNewPricePhp: 380,
    });
  });

  it('stores daily snapshots (upsert) and detects demo data', async () => {
    await impactRepo.saveSnapshot(h.db, '2026-12-01', { itemsReused: 1 });
    await impactRepo.saveSnapshot(h.db, '2026-12-02', { itemsReused: 2 });
    await impactRepo.saveSnapshot(h.db, '2026-12-02', { itemsReused: 3 });
    expect(await impactRepo.latestSnapshot(h.db)).toMatchObject({
      day: '2026-12-02',
      data: { itemsReused: 3 },
    });
    expect(await impactRepo.isDemoData(h.db)).toBe(false);
    await hubsRepo.createHub(h.db, {
      name: 'Gamma (demo)',
      kind: 'school',
      address: 'g',
      city: 'c',
    });
    expect(await impactRepo.isDemoData(h.db)).toBe(true);
  });
});

describe('notifications', () => {
  it('creates one pickup reminder per hold ending within 12 hours', async () => {
    const seeker = await insertTestUser(h);
    const past = new Date(Date.now() - 64 * 3.6e6); // expires in ~8 h
    const item = await itemsRepo.createItem(h.db, {
      hubId: hubA,
      category: 'polo',
      audience: 'workwear',
      sizeLabel: 'L',
      sleeve: 'short',
      condition: 'good',
      measurements: { chest_flat: 52, shoulder: 44, body_length: 72 },
    });
    await reservationsRepo.reserve(h.db, { ...base, itemId: item.id, seekerId: seeker, now: past });
    await reserveItem(hubA, 'polo', seeker); // expires in 72 h: no reminder yet

    expect(await notificationsRepo.createPickupReminders(h.db)).toBe(1);
    expect(await notificationsRepo.createPickupReminders(h.db)).toBe(0);
    const list = await notificationsRepo.listForUser(h.db, seeker);
    expect(list.map((n) => n.kind)).toEqual(['pickup.reminder']);
    expect(await notificationsRepo.unreadCount(h.db, seeker)).toBe(1);
    expect(await notificationsRepo.markAllRead(h.db, seeker)).toBe(1);
    expect(await notificationsRepo.unreadCount(h.db, seeker)).toBe(0);
  });

  it('never stores two reminders for one hold, even when runners overlap', async () => {
    const seeker = await insertTestUser(h);
    const past = new Date(Date.now() - 64 * 3.6e6);
    const item = await itemsRepo.createItem(h.db, {
      hubId: hubB,
      category: 'pants',
      audience: 'workwear',
      sizeLabel: '32',
      sleeve: 'none',
      condition: 'good',
      measurements: { waist_flat: 40, hip_flat: 52, inseam: 78 },
    });
    const res = await reservationsRepo.reserve(h.db, {
      ...base,
      itemId: item.id,
      seekerId: seeker,
      now: past,
    });
    if (!res.ok) throw new Error('reserve failed');
    const counts = await Promise.all([
      notificationsRepo.createPickupReminders(h.db),
      notificationsRepo.createPickupReminders(h.db),
    ]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    const dup = h.db.insert(notifications).values({
      userId: seeker,
      kind: 'pickup.reminder',
      payload: { reservationId: res.reservation.id },
    });
    await expect(dup).rejects.toThrow();
  });

  it('ignores unknown kinds in the unread count', async () => {
    const seeker = await insertTestUser(h);
    await h.db.insert(notifications).values({ userId: seeker, kind: 'future.kind', payload: {} });
    expect(await notificationsRepo.unreadCount(h.db, seeker)).toBe(0);
  });
});
