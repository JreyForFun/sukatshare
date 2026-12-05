import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DbHandle } from '@sukatshare/db/testing';

const ctx = vi.hoisted(() => {
  process.env.PICKUP_CODE_SECRET = 'unit-pickup-secret-unit-pickup-secret-01';
  return { h: undefined as DbHandle | undefined, user: { id: '', role: 'hub_staff' } };
});

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/db', () => ({ getDb: async () => ctx.h!.db }));
vi.mock('@/server/session', () => ({ requireRole: async () => ctx.user }));

const { hubsRepo, itemsRepo, reservationsRepo } = await import('@sukatshare/db');
const { createTestDb, insertTestUser } = await import('@sukatshare/db/testing');
const { pickupAction } = await import('./pickup');
const { pickupCodeFor, pickupCodeHash } = await import('@/server/pickup-code');

let hubA: string;
let staffA: string;
let staffB: string;
let staffNoHub: string;

const form = (fields: Record<string, string>): FormData => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const asStaff = (id: string) => {
  ctx.user = { id, role: 'hub_staff' };
};

/** Active reservation in hub A; returns its id and spoken pickup code. */
async function reservationInHubA(): Promise<{ id: string; code: string }> {
  const h = ctx.h!;
  const seeker = await insertTestUser(h);
  const item = await itemsRepo.createItem(h.db, {
    hubId: hubA,
    category: 'polo',
    audience: 'school_uniform',
    sizeLabel: 'M',
    sleeve: 'short',
    condition: 'good',
    measurements: { chest_flat: 48, shoulder: 40, body_length: 68 },
  });
  const id = crypto.randomUUID();
  const code = pickupCodeFor(id);
  const res = await reservationsRepo.reserve(h.db, {
    id,
    itemId: item.id,
    seekerId: seeker,
    pickupCodeHash: pickupCodeHash(code),
    holdHours: 72,
    maxActive: 3,
  });
  if (!res.ok) throw new Error('reserve failed');
  return { id, code };
}

beforeAll(async () => {
  ctx.h = await createTestDb();
  const h = ctx.h;
  hubA = (await hubsRepo.createHub(h.db, { name: 'A', kind: 'school', address: 'a', city: 'c' }))
    .id;
  const hubB = (
    await hubsRepo.createHub(h.db, { name: 'B', kind: 'school', address: 'b', city: 'c' })
  ).id;
  staffA = await insertTestUser(h, { role: 'hub_staff' });
  staffB = await insertTestUser(h, { role: 'hub_staff' });
  staffNoHub = await insertTestUser(h, { role: 'hub_staff' });
  await hubsRepo.assignStaff(h.db, hubA, staffA);
  await hubsRepo.assignStaff(h.db, hubB, staffB);
});
afterAll(async () => {
  await ctx.h?.close();
});
beforeEach(() => asStaff(staffA));

describe('pickupAction', () => {
  it('finds a reservation by code in the staff hub and hands it over', async () => {
    const { id, code } = await reservationInHubA();
    const found = await pickupAction({ status: 'idle' }, form({ intent: 'lookup', code }));
    expect(found.candidates?.map((c) => c.id)).toEqual([id]);
    const done = await pickupAction(
      { status: 'idle' },
      form({ intent: 'collect', code, reservationId: id }),
    );
    expect(done).toEqual({ status: 'success', message: 'handedOver' });
  });

  it('never collects a reservation the code does not match', async () => {
    const first = await reservationInHubA();
    const other = await reservationInHubA();
    const res = await pickupAction(
      { status: 'idle' },
      form({ intent: 'collect', code: first.code, reservationId: other.id }),
    );
    expect(res.message).toBe('pickupNotFound');
    const again = await pickupAction(
      { status: 'idle' },
      form({ intent: 'lookup', code: other.code }),
    );
    expect(again.candidates?.map((c) => c.id)).toEqual([other.id]);
  });

  it('staff of another hub cannot look up or collect the code', async () => {
    const { id, code } = await reservationInHubA();
    asStaff(staffB);
    expect((await pickupAction({ status: 'idle' }, form({ intent: 'lookup', code }))).message).toBe(
      'pickupNotFound',
    );
    expect(
      (await pickupAction({ status: 'idle' }, form({ intent: 'collect', code, reservationId: id })))
        .message,
    ).toBe('pickupNotFound');
  });

  it('tells staff without a hub instead of counting a miss', async () => {
    const { code } = await reservationInHubA();
    asStaff(staffNoHub);
    const res = await pickupAction({ status: 'idle' }, form({ intent: 'lookup', code }));
    expect(res.message).toBe('noHubAssigned');
  });

  it('rejects malformed codes and caps the typed input', async () => {
    const res = await pickupAction(
      { status: 'idle' },
      form({ intent: 'lookup', code: 'X'.repeat(200) }),
    );
    expect(res.fieldErrors).toEqual({ code: 'pickupCodeFormat' });
    expect(res.values?.code).toHaveLength(32);
  });

  it('blocks lookups after 20 misses in an hour, even for a valid code', async () => {
    const staff = await insertTestUser(ctx.h!, { role: 'hub_staff' });
    await hubsRepo.assignStaff(ctx.h!.db, hubA, staff);
    asStaff(staff);
    const { code } = await reservationInHubA();
    for (let i = 0; i < 20; i++) {
      const miss = await pickupAction(
        { status: 'idle' },
        form({ intent: 'lookup', code: 'ZZZZZZ' }),
      );
      expect(miss.message).toBe('pickupNotFound');
    }
    const blocked = await pickupAction({ status: 'idle' }, form({ intent: 'lookup', code }));
    expect(blocked.message).toBe('rateLimited');
  });
});
