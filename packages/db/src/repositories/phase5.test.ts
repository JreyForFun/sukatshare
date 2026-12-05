import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbHandle } from '../client';
import { createTestDb, insertTestUser } from '../testing/index';
import { donationsRepo, hubsRepo, itemsRepo } from './index';

let h: DbHandle;
beforeAll(async () => {
  h = await createTestDb();
});
afterAll(async () => {
  await h.close();
});

const newHub = (name: string, active = true) =>
  hubsRepo.createHub(h.db, { name, kind: 'school', address: 'a', city: 'Naga', active });

describe('donations repository', () => {
  it('records pledges only to active hubs', async () => {
    const donor = await insertTestUser(h, { role: 'donor' });
    const inactive = await newHub('Closed hub', false);
    await expect(
      donationsRepo.createPledge(h.db, {
        donorId: donor,
        hubId: inactive.id,
        description: '3 polos',
        estItems: 3,
      }),
    ).rejects.toThrow(donationsRepo.InactiveHubError);
  });

  it('lists, receives and cancels pledges within scope', async () => {
    const donor = await insertTestUser(h, { role: 'donor' });
    const other = await insertTestUser(h, { role: 'donor' });
    const hub = await newHub('Pledge hub');
    const otherHub = await newHub('Other hub');
    const p1 = await donationsRepo.createPledge(h.db, {
      donorId: donor,
      hubId: hub.id,
      description: '2 pants',
      estItems: 2,
    });
    const p2 = await donationsRepo.createPledge(h.db, {
      donorId: donor,
      hubId: hub.id,
      description: '1 blazer',
      estItems: 1,
    });

    const mine = await donationsRepo.listForDonor(h.db, donor);
    expect(mine.map((d) => d.id).sort()).toEqual([p1.id, p2.id].sort());
    expect(mine[0]?.hubName).toBe('Pledge hub');
    expect(await donationsRepo.listForDonor(h.db, other)).toEqual([]);

    const scope = { hubIds: [hub.id] };
    expect(await donationsRepo.listInScope(h.db, { hubIds: [otherHub.id] })).toEqual([]);
    expect(await donationsRepo.listInScope(h.db, { hubIds: [] })).toEqual([]);
    expect((await donationsRepo.listInScope(h.db, scope, { status: ['pledged'] })).length).toBe(2);

    // Out-of-scope staff cannot receive it.
    expect(
      await donationsRepo.markReceived(h.db, p1.id, { hubIds: [otherHub.id] }),
    ).toBeUndefined();
    const received = await donationsRepo.markReceived(h.db, p1.id, scope);
    expect(received?.status).toBe('received');
    expect(received?.receivedAt).toBeInstanceOf(Date);
    expect(await donationsRepo.markReceived(h.db, p1.id, scope)).toBeUndefined();

    // Only the donor can cancel, and only while pledged.
    expect(await donationsRepo.cancelPledge(h.db, p2.id, other)).toBeUndefined();
    expect((await donationsRepo.cancelPledge(h.db, p2.id, donor))?.status).toBe('cancelled');
    expect(await donationsRepo.cancelPledge(h.db, p1.id, donor)).toBeUndefined();

    expect((await donationsRepo.getInScope(h.db, p1.id, scope))?.id).toBe(p1.id);
    expect(await donationsRepo.getInScope(h.db, p1.id, { hubIds: [otherHub.id] })).toBeUndefined();
  });
});

describe('hub staff and item filters', () => {
  it('lists staff for a hub', async () => {
    const hub = await newHub('Staffed hub');
    const s1 = await insertTestUser(h, { role: 'hub_staff' });
    await hubsRepo.assignStaff(h.db, hub.id, s1);
    const staff = await hubsRepo.listStaff(h.db, hub.id);
    expect(staff).toHaveLength(1);
    expect(staff[0]?.userId).toBe(s1);
    expect(staff[0]?.email).toContain('@example.test');
  });

  it('filters items by audience, hub and donation', async () => {
    const hub = await newHub('Filter hub');
    const donor = await insertTestUser(h, { role: 'donor' });
    const pledge = await donationsRepo.createPledge(h.db, {
      donorId: donor,
      hubId: hub.id,
      description: 'x',
      estItems: 1,
    });
    const linked = await itemsRepo.createItem(h.db, {
      hubId: hub.id,
      category: 'skirt',
      audience: 'school_uniform',
      sizeLabel: 'S',
      sleeve: 'none',
      condition: 'good',
      measurements: { waist_flat: 32, hip_flat: 45, length: 55 },
      donationId: pledge.id,
    });
    await itemsRepo.createItem(h.db, {
      hubId: hub.id,
      category: 'pants',
      audience: 'workwear',
      sizeLabel: '32',
      sleeve: 'none',
      condition: 'fair',
      measurements: { waist_flat: 40, hip_flat: 52, inseam: 78 },
    });
    const scope = { hubIds: [hub.id] };
    expect(
      (await itemsRepo.listItems(h.db, scope, { audiences: ['school_uniform'] })).map((i) => i.id),
    ).toEqual([linked.id]);
    expect(
      (await itemsRepo.listItems(h.db, 'all', { donationId: pledge.id })).map((i) => i.id),
    ).toEqual([linked.id]);
    expect(await itemsRepo.listItems(h.db, 'all', { hubId: hub.id })).toHaveLength(2);
  });
});

describe('item edit guard', () => {
  it('refuses to edit reserved or collected items', async () => {
    const hub = await newHub('Guard hub');
    const item = await itemsRepo.createItem(h.db, {
      hubId: hub.id,
      category: 'tshirt',
      audience: 'workwear',
      sizeLabel: 'M',
      sleeve: 'short',
      condition: 'good',
      measurements: { chest_flat: 50, shoulder: 44, body_length: 70 },
    });
    const { items } = await import('../schema/index');
    const { eq } = await import('drizzle-orm');
    await h.db.update(items).set({ status: 'reserved' }).where(eq(items.id, item.id));
    expect(
      await itemsRepo.updateItemDetails(h.db, item.id, 'all', { sizeLabel: 'L' }),
    ).toBeUndefined();
    await h.db.update(items).set({ status: 'withdrawn' }).where(eq(items.id, item.id));
    expect(
      (await itemsRepo.updateItemDetails(h.db, item.id, 'all', { sizeLabel: 'L' }))?.sizeLabel,
    ).toBe('L');
  });
});
