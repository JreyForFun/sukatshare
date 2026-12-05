import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, insertTestUser } from '../testing/index';
import type { DbHandle } from '../client';
import {
  auditRepo,
  hubsRepo,
  itemsRepo,
  privacyRepo,
  rateLimitRepo,
  seekersRepo,
  usersRepo,
} from './index';
import { auditLog, fitFeedback, items, reservations, user } from '../schema/index';

let h: DbHandle;
beforeAll(async () => {
  h = await createTestDb();
});
afterAll(async () => {
  await h.close();
});

describe('rate limit (fixed window)', () => {
  it('allows up to max requests per window then blocks with retryAfter', async () => {
    const rule = { window: 60, max: 3 };
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimitRepo.consume(h.db, 'k1', rule));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[3]!.retryAfter).toBeGreaterThan(0);
    expect(results[3]!.retryAfter).toBeLessThanOrEqual(60);
    expect(results[0]!.retryAfter).toBeNull();
  });

  it('resets after the window elapses', async () => {
    const rule = { window: 1, max: 1 };
    expect((await rateLimitRepo.consume(h.db, 'k2', rule)).allowed).toBe(true);
    expect((await rateLimitRepo.consume(h.db, 'k2', rule)).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 1100));
    expect((await rateLimitRepo.consume(h.db, 'k2', rule)).allowed).toBe(true);
  });

  it('keeps keys independent', async () => {
    const rule = { window: 60, max: 1 };
    expect((await rateLimitRepo.consume(h.db, 'a', rule)).allowed).toBe(true);
    expect((await rateLimitRepo.consume(h.db, 'b', rule)).allowed).toBe(true);
  });

  it('rejects invalid rules', async () => {
    await expect(rateLimitRepo.consume(h.db, 'x', { window: 0, max: 1 })).rejects.toThrow(
      RangeError,
    );
  });
});

describe('users', () => {
  it('reads a user and changes the role', async () => {
    const id = await insertTestUser(h);
    expect((await usersRepo.getUser(h.db, id))?.role).toBe('seeker');
    await usersRepo.setRole(h.db, id, 'donor');
    expect((await usersRepo.getUser(h.db, id))?.role).toBe('donor');
    await usersRepo.setLocale(h.db, id, 'fil');
    expect((await usersRepo.getUser(h.db, id))?.locale).toBe('fil');
  });
});

describe('seeker onboarding', () => {
  it('saves an adult profile with privacy and measurement consent', async () => {
    const id = await insertTestUser(h);
    await seekersRepo.completeOnboarding(h.db, id, {
      ageBand: '18_24',
      purpose: 'interview',
      consentVersion: 'v-test',
    });
    const p = await seekersRepo.getProfile(h.db, id);
    expect(p).toMatchObject({ isMinor: false, roomToGrow: false, purpose: 'interview' });
    const kinds = (await seekersRepo.listConsents(h.db, id)).map((c) => c.kind).sort();
    expect(kinds).toEqual(['measurement', 'privacy']);
  });

  it('requires guardian details for minors and records guardian consent', async () => {
    const id = await insertTestUser(h);
    await expect(
      seekersRepo.completeOnboarding(h.db, id, {
        ageBand: '13_17',
        purpose: 'school',
        consentVersion: 'v',
      }),
    ).rejects.toThrow(seekersRepo.GuardianRequiredError);

    await seekersRepo.completeOnboarding(h.db, id, {
      ageBand: '13_17',
      purpose: 'school',
      consentVersion: 'v',
      guardian: { name: 'Maria Santos', contact: '0917 000 0000' },
    });
    const p = await seekersRepo.getProfile(h.db, id);
    expect(p).toMatchObject({ isMinor: true, roomToGrow: true, guardianName: 'Maria Santos' });
    expect(p?.guardianConsentAt).toBeInstanceOf(Date);
    expect((await seekersRepo.listConsents(h.db, id)).map((c) => c.kind)).toContain('guardian');
  });

  it('runs once: a second call changes nothing and adds no consents', async () => {
    const id = await insertTestUser(h);
    const minor = {
      ageBand: '13_17',
      purpose: 'school',
      consentVersion: 'v',
      guardian: { name: 'G', contact: '0917' },
    } as const;
    expect(await seekersRepo.completeOnboarding(h.db, id, minor)).toBe(true);
    const again = await seekersRepo.completeOnboarding(h.db, id, {
      ageBand: '25_plus',
      purpose: 'work',
      consentVersion: 'v',
    });
    expect(again).toBe(false);
    expect(await seekersRepo.getProfile(h.db, id)).toMatchObject({
      isMinor: true,
      guardianName: 'G',
      purpose: 'school',
    });
    expect(await seekersRepo.listConsents(h.db, id)).toHaveLength(3);
  });
});

describe('privacy: export and delete', () => {
  async function seedSeekerWithReservation() {
    const seeker = await insertTestUser(h);
    const hub = await hubsRepo.createHub(h.db, {
      name: 'P',
      kind: 'school',
      address: 'a',
      city: 'b',
    });
    const item = await itemsRepo.createItem(h.db, {
      hubId: hub.id,
      category: 'pants',
      audience: 'workwear',
      sizeLabel: '30',
      sleeve: 'none',
      condition: 'good',
      measurements: { waist_flat: 38, hip_flat: 50, inseam: 76 },
      status: 'reserved',
    });
    const [active] = await h.db
      .insert(reservations)
      .values({
        itemId: item.id,
        seekerId: seeker,
        pickupCodeHash: 'h',
        expiresAt: new Date(Date.now() + 3600_000),
      })
      .returning();
    const [done] = await h.db
      .insert(reservations)
      .values({
        itemId: item.id,
        seekerId: seeker,
        status: 'collected',
        collectedAt: new Date(),
        pickupCodeHash: 'h2',
        expiresAt: new Date(Date.now() + 3600_000),
      })
      .returning();
    await h.db
      .insert(fitFeedback)
      .values({ reservationId: done!.id, result: 'fits', comment: 'My name is Ana' });
    await seekersRepo.completeOnboarding(h.db, seeker, {
      ageBand: '18_24',
      purpose: 'school',
      consentVersion: 'v',
    });
    await auditRepo.audit(h.db, seeker, 'reservation.create', 'reservation', active!.id, {
      userId: seeker,
    });
    await auditRepo.audit(h.db, 'staff-x', 'user.view', 'user', seeker);
    return { seeker, item, active: active!, done: done! };
  }

  it('exports the user’s own data', async () => {
    const { seeker } = await seedSeekerWithReservation();
    const data = await privacyRepo.exportUserData(h.db, seeker);
    expect(data.user?.id).toBe(seeker);
    expect(data.profile?.userId).toBe(seeker);
    expect(data.consents.length).toBe(2);
    expect(data.reservations.length).toBe(2);
    expect(data.reservations.every((r) => !('pickupCodeHash' in r))).toBe(true);
    expect(data.feedback.length).toBe(1);
    expect(data.measurementSets).toEqual([]);
  });

  it('deletes the account, releases items and anonymizes history', async () => {
    const { seeker, item, active, done } = await seedSeekerWithReservation();
    const token = await privacyRepo.deleteUserAccount(h.db, seeker);
    expect(token).toMatch(/^deleted:/);

    expect(await usersRepo.getUser(h.db, seeker)).toBeUndefined();
    expect(await seekersRepo.getProfile(h.db, seeker)).toBeUndefined();

    const [a] = await h.db.select().from(reservations).where(eq(reservations.id, active.id));
    expect(a).toMatchObject({ status: 'cancelled', seekerId: null });
    const [it2] = await h.db.select().from(items).where(eq(items.id, item.id));
    expect(it2?.status).toBe('available');

    const [fb] = await h.db
      .select()
      .from(fitFeedback)
      .where(eq(fitFeedback.reservationId, done.id));
    expect(fb).toMatchObject({ result: 'fits', comment: null });

    const audits = await h.db.select().from(auditLog);
    const json = JSON.stringify(audits);
    expect(json).not.toContain(seeker);
    expect(audits.some((r) => r.action === 'account.delete' && r.actorId === token)).toBe(true);
    expect(await h.db.select().from(user).where(eq(user.id, seeker))).toEqual([]);
  });

  it('returns null when deleting an unknown user', async () => {
    expect(await privacyRepo.deleteUserAccount(h.db, 'nope')).toBeNull();
  });
});
