import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { executeRows, pingDb, type DbHandle } from '../client';
import { createTestDb, insertTestUser } from '../testing/index';
import { hubsRepo, itemsRepo, auditRepo } from './index';
import { reservations } from '../schema/index';

let h: DbHandle;

beforeAll(async () => {
  h = await createTestDb();
});
afterAll(async () => {
  await h.close();
});

describe('db integration (PGlite + migrations)', () => {
  it('pings the database', async () => {
    expect(await pingDb(h.db)).toBe(true);
    const rows = await executeRows<{ n: number }>(h.db, sql`select 41 + 1 as n`);
    expect(rows).toEqual([{ n: 42 }]);
  });

  it('round-trips hubs, staff and items', async () => {
    const staffId = await insertTestUser(h, { role: 'hub_staff' });
    const hub = await hubsRepo.createHub(h.db, {
      name: 'Test Hub',
      kind: 'school',
      address: '1 Test St',
      city: 'Naga',
    });
    await hubsRepo.assignStaff(h.db, hub.id, staffId);
    await hubsRepo.assignStaff(h.db, hub.id, staffId); // idempotent
    expect(await hubsRepo.hubIdsForStaff(h.db, staffId)).toEqual([hub.id]);

    const item = await itemsRepo.createItem(h.db, {
      hubId: hub.id,
      category: 'polo',
      audience: 'school_uniform',
      sizeLabel: 'M',
      sleeve: 'short',
      condition: 'good',
      measurements: { chest_flat: 48, shoulder: 40, body_length: 68 },
      intakeBy: staffId,
    });
    const loaded = await itemsRepo.getItem(h.db, item.id);
    expect(loaded?.measurements).toEqual({ chest_flat: 48, shoulder: 40, body_length: 68 });
    expect(loaded?.status).toBe('available');

    const scope = { hubIds: [hub.id] };
    const listed = await itemsRepo.listItems(h.db, scope, { status: ['available'] });
    expect(listed.map((i) => i.id)).toEqual([item.id]);
    expect(await itemsRepo.listItems(h.db, { hubIds: [] })).toEqual([]);
    expect(
      await itemsRepo.getItemInScope(h.db, item.id, {
        hubIds: ['00000000-0000-0000-0000-000000000000'],
      }),
    ).toBeUndefined();

    const edited = await itemsRepo.updateItemDetails(h.db, item.id, scope, { sizeLabel: 'L' });
    expect(edited?.sizeLabel).toBe('L');
    await expect(
      itemsRepo.updateItemDetails(h.db, item.id, scope, { sleeve: 'long' }),
    ).rejects.toThrow(itemsRepo.InvalidGarmentError);

    const withdrawn = await itemsRepo.withdrawItem(h.db, item.id, scope);
    expect(withdrawn?.status).toBe('withdrawn');
    expect(await itemsRepo.withdrawItem(h.db, item.id, scope)).toBeUndefined();

    await hubsRepo.removeStaff(h.db, hub.id, staffId);
    expect(await hubsRepo.hubIdsForStaff(h.db, staffId)).toEqual([]);
  });

  it('enforces one active reservation per item', async () => {
    const seeker = await insertTestUser(h);
    const hub = await hubsRepo.createHub(h.db, {
      name: 'H2',
      kind: 'barangay',
      address: 'a',
      city: 'b',
    });
    const item = await itemsRepo.createItem(h.db, {
      hubId: hub.id,
      category: 'pants',
      audience: 'workwear',
      sizeLabel: '30',
      sleeve: 'none',
      condition: 'like_new',
      measurements: { waist_flat: 38, hip_flat: 50, inseam: 76 },
    });
    const base = {
      itemId: item.id,
      seekerId: seeker,
      pickupCodeHash: 'x',
      expiresAt: new Date(Date.now() + 3600_000),
    };
    await h.db.insert(reservations).values(base);
    await expect(h.db.insert(reservations).values(base)).rejects.toThrow();
    await h.db.insert(reservations).values({ ...base, status: 'cancelled' });
  });

  it('writes and pages the audit log', async () => {
    for (let i = 0; i < 5; i++) await auditRepo.audit(h.db, null, 'test.action', 'thing', `${i}`);
    const page1 = await auditRepo.listAudit(h.db, { limit: 3 });
    expect(page1).toHaveLength(3);
    const page2 = await auditRepo.listAudit(h.db, { limit: 3, beforeId: page1.at(-1)!.id });
    expect(page2.length).toBeGreaterThanOrEqual(2);
    expect(page2[0]!.id).toBeLessThan(page1.at(-1)!.id);
  });

  it('rejects invalid garment measurements and constraint violations', async () => {
    const hub = await hubsRepo.createHub(h.db, {
      name: 'H3',
      kind: 'school',
      address: 'a',
      city: 'b',
    });
    await expect(
      itemsRepo.createItem(h.db, {
        hubId: hub.id,
        category: 'pants',
        audience: 'workwear',
        sizeLabel: '30',
        sleeve: 'none',
        condition: 'good',
        measurements: { chest_flat: 40, shoulder: 40, body_length: 60 },
      }),
    ).rejects.toThrow(itemsRepo.InvalidGarmentError);
    await expect(
      hubsRepo.createHub(h.db, { name: 'bad', kind: 'school', address: 'a', city: 'b', lat: 200 }),
    ).rejects.toThrow();
  });

  it('lists hubs filtered by active', async () => {
    const hub = await hubsRepo.createHub(h.db, {
      name: 'AAA Inactive',
      kind: 'school',
      address: 'a',
      city: 'b',
      active: false,
    });
    const all = await hubsRepo.listHubs(h.db);
    const active = await hubsRepo.listHubs(h.db, { activeOnly: true });
    expect(all.some((x) => x.id === hub.id)).toBe(true);
    expect(active.some((x) => x.id === hub.id)).toBe(false);
    expect((await hubsRepo.updateHub(h.db, hub.id, { active: true }))?.active).toBe(true);
    expect((await hubsRepo.getHub(h.db, hub.id))?.name).toBe('AAA Inactive');
  });
});
