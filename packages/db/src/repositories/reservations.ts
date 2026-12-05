import { and, desc, eq, inArray, lte, gt, sql, type SQL } from 'drizzle-orm';
import type { FeedbackResult } from '@sukatshare/shared';
import type { Db } from '../client';
import { fitFeedback, hubs, items, notifications, reservations, user } from '../schema/index';
import type { HubScope } from './items';

export type Reservation = typeof reservations.$inferSelect;

/**
 * Lock order everywhere: item row first, then the seeker's user row. Keeping one order
 * prevents deadlocks between concurrent reserve / cancel / collect transactions.
 */

const activeUnexpired = (now: Date): SQL =>
  and(eq(reservations.status, 'active'), gt(reservations.expiresAt, now))!;

/** Marks due reservations of one item expired and frees the item (inside a tx holding the item lock). */
async function expireForItem(tx: Db, itemId: string, now: Date): Promise<number> {
  const expired = await tx
    .update(reservations)
    .set({ status: 'expired' })
    .where(
      and(
        eq(reservations.itemId, itemId),
        eq(reservations.status, 'active'),
        lte(reservations.expiresAt, now),
      ),
    )
    .returning({ id: reservations.id });
  if (expired.length) {
    await tx
      .update(items)
      .set({ status: 'available' })
      .where(and(eq(items.id, itemId), eq(items.status, 'reserved')));
  }
  return expired.length;
}

type PgErr = { code?: unknown; constraint?: unknown };
const ONE_ACTIVE_INDEX = 'reservations_one_active_per_item';

/** A racing reserve won the partial unique index (directly or wrapped by drizzle). */
function isOneActiveViolation(err: unknown): boolean {
  const e = err as PgErr & { cause?: PgErr };
  return [e, e.cause].some((x) => x?.code === '23505' && x.constraint === ONE_ACTIVE_INDEX);
}

export interface ReserveInput {
  /** Optional caller-chosen id (the pickup code is derived from it). */
  id?: string;
  itemId: string;
  seekerId: string;
  pickupCodeHash: string;
  holdHours: number;
  maxActive: number;
  now?: Date;
}

export type ReserveResult =
  { ok: true; reservation: Reservation } | { ok: false; error: 'unavailable' | 'limit' };

/** Reserves an item: row locks + partial unique index guarantee one winner per item. */
export async function reserve(db: Db, input: ReserveInput): Promise<ReserveResult> {
  const now = input.now ?? new Date();
  try {
    return await db.transaction(async (tx) => {
      const [item] = await tx
        .select({ id: items.id, status: items.status, hubActive: hubs.active })
        .from(items)
        .innerJoin(hubs, eq(hubs.id, items.hubId))
        .where(eq(items.id, input.itemId))
        .for('update', { of: items });
      if (!item || !item.hubActive) return { ok: false, error: 'unavailable' } as const;
      await expireForItem(tx, item.id, now);
      const [fresh] = await tx
        .select({ status: items.status })
        .from(items)
        .where(eq(items.id, item.id));
      if (fresh?.status !== 'available') return { ok: false, error: 'unavailable' } as const;

      await tx
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, input.seekerId))
        .for('no key update');
      const [{ n } = { n: 0 }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(reservations)
        .where(and(eq(reservations.seekerId, input.seekerId), activeUnexpired(now)));
      if (n >= input.maxActive) return { ok: false, error: 'limit' } as const;

      const [reservation] = await tx
        .insert(reservations)
        .values({
          ...(input.id ? { id: input.id } : {}),
          itemId: item.id,
          seekerId: input.seekerId,
          pickupCodeHash: input.pickupCodeHash,
          createdAt: now,
          expiresAt: new Date(now.getTime() + input.holdHours * 3_600_000),
        })
        .returning();
      if (!reservation) throw new Error('reserve: insert returned no row');
      await tx.update(items).set({ status: 'reserved' }).where(eq(items.id, item.id));
      return { ok: true, reservation } as const;
    });
  } catch (err) {
    // A racing transaction won the partial unique index: report it as taken.
    if (isOneActiveViolation(err)) return { ok: false, error: 'unavailable' };
    throw err;
  }
}

export interface SeekerReservation {
  id: string;
  status: Reservation['status'];
  createdAt: Date;
  expiresAt: Date;
  collectedAt: Date | null;
  itemId: string;
  category: (typeof items.$inferSelect)['category'];
  sizeLabel: string;
  photoKey: string | null;
  hubName: string;
  hubAddress: string;
  hubCity: string;
  hubHours: string;
  feedback: FeedbackResult | null;
}

/** A seeker's reservations, newest first. Active-but-due rows are reported as expired. */
export async function listForSeeker(
  db: Db,
  seekerId: string,
  now = new Date(),
): Promise<SeekerReservation[]> {
  const rows = await db
    .select({
      id: reservations.id,
      status: reservations.status,
      createdAt: reservations.createdAt,
      expiresAt: reservations.expiresAt,
      collectedAt: reservations.collectedAt,
      itemId: items.id,
      category: items.category,
      sizeLabel: items.sizeLabel,
      photoKey: items.photoKey,
      hubName: hubs.name,
      hubAddress: hubs.address,
      hubCity: hubs.city,
      hubHours: hubs.hours,
      feedback: fitFeedback.result,
    })
    .from(reservations)
    .innerJoin(items, eq(items.id, reservations.itemId))
    .innerJoin(hubs, eq(hubs.id, items.hubId))
    .leftJoin(fitFeedback, eq(fitFeedback.reservationId, reservations.id))
    .where(eq(reservations.seekerId, seekerId))
    .orderBy(desc(reservations.createdAt), desc(reservations.id))
    .limit(50);
  return rows.map((r) =>
    r.status === 'active' && r.expiresAt <= now ? { ...r, status: 'expired' as const } : r,
  );
}

export async function countActive(db: Db, seekerId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(reservations)
    .where(and(eq(reservations.seekerId, seekerId), activeUnexpired(now)));
  return row?.n ?? 0;
}

/** Ends an active reservation with `status` and frees its item. Item is locked first. */
async function endActive(
  db: Db,
  reservationId: string,
  status: 'cancelled' | 'no_show',
  guard: (r: Reservation, hubId: string) => boolean,
  notifyKind?: string,
): Promise<Reservation | undefined> {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(reservations).where(eq(reservations.id, reservationId));
    if (!r || r.status !== 'active') return undefined;
    const [item] = await tx
      .select({ id: items.id, hubId: items.hubId })
      .from(items)
      .where(eq(items.id, r.itemId))
      .for('update');
    if (!item || !guard(r, item.hubId)) return undefined;
    const [ended] = await tx
      .update(reservations)
      .set({ status })
      .where(and(eq(reservations.id, r.id), eq(reservations.status, 'active')))
      .returning();
    if (!ended) return undefined;
    await tx
      .update(items)
      .set({ status: 'available' })
      .where(and(eq(items.id, item.id), eq(items.status, 'reserved')));
    if (notifyKind && r.seekerId) {
      await tx.insert(notifications).values({
        userId: r.seekerId,
        kind: notifyKind,
        payload: { reservationId: r.id },
      });
    }
    return ended;
  });
}

const inScopeHub = (scope: HubScope, hubId: string) =>
  scope === 'all' || scope.hubIds.includes(hubId);

/** The seeker cancels their own active reservation. */
export function cancel(db: Db, reservationId: string, seekerId: string) {
  return endActive(db, reservationId, 'cancelled', (r) => r.seekerId === seekerId);
}

/** Staff mark a reservation whose hold has ended as a no-show; the seeker is notified. */
export function markNoShow(db: Db, reservationId: string, scope: HubScope, now = new Date()) {
  return endActive(
    db,
    reservationId,
    'no_show',
    (r, hubId) => r.expiresAt <= now && inScopeHub(scope, hubId),
    'reservation.no_show',
  );
}

export interface PickupCandidate {
  id: string;
  pickupCodeHash: string;
  expiresAt: Date;
  seekerName: string | null;
  category: (typeof items.$inferSelect)['category'];
  sizeLabel: string;
  hubName: string;
}

/** Active, unexpired reservations in the staff member's hubs that carry this code hash. */
export async function findForPickup(
  db: Db,
  codeHash: string,
  scope: HubScope,
  now = new Date(),
): Promise<PickupCandidate[]> {
  if (scope !== 'all' && scope.hubIds.length === 0) return [];
  return db
    .select({
      id: reservations.id,
      pickupCodeHash: reservations.pickupCodeHash,
      expiresAt: reservations.expiresAt,
      seekerName: user.name,
      category: items.category,
      sizeLabel: items.sizeLabel,
      hubName: hubs.name,
    })
    .from(reservations)
    .innerJoin(items, eq(items.id, reservations.itemId))
    .innerJoin(hubs, eq(hubs.id, items.hubId))
    .leftJoin(user, eq(user.id, reservations.seekerId))
    .where(
      and(
        eq(reservations.pickupCodeHash, codeHash),
        activeUnexpired(now),
        scope === 'all' ? undefined : inArray(items.hubId, [...scope.hubIds]),
      ),
    )
    .limit(5);
}

/** Staff hand over the item: reservation + item collected, seeker notified. */
export async function collect(
  db: Db,
  reservationId: string,
  staffId: string,
  scope: HubScope,
  now = new Date(),
): Promise<Reservation | undefined> {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(reservations).where(eq(reservations.id, reservationId));
    if (!r || r.status !== 'active' || r.expiresAt <= now) return undefined;
    const [item] = await tx
      .select({ id: items.id, hubId: items.hubId, category: items.category })
      .from(items)
      .where(eq(items.id, r.itemId))
      .for('update');
    if (!item || !inScopeHub(scope, item.hubId)) return undefined;
    const [done] = await tx
      .update(reservations)
      .set({ status: 'collected', collectedAt: now, collectedBy: staffId })
      .where(and(eq(reservations.id, r.id), eq(reservations.status, 'active')))
      .returning();
    if (!done) return undefined;
    await tx
      .update(items)
      .set({ status: 'collected' })
      .where(and(eq(items.id, item.id), eq(items.status, 'reserved')));
    if (r.seekerId) {
      await tx.insert(notifications).values({
        userId: r.seekerId,
        kind: 'pickup.collected',
        payload: { reservationId: r.id, category: item.category },
      });
    }
    return done;
  });
}

export interface FeedbackInput {
  result: FeedbackResult;
  dims?: Record<string, 'fits' | 'too_small' | 'too_big'>;
  comment?: string | null;
}

/** "Did it fit?" for a collected reservation of this seeker. Once per reservation. */
export async function submitFeedback(
  db: Db,
  reservationId: string,
  seekerId: string,
  input: FeedbackInput,
): Promise<boolean> {
  const [r] = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(
      and(
        eq(reservations.id, reservationId),
        eq(reservations.seekerId, seekerId),
        eq(reservations.status, 'collected'),
      ),
    );
  if (!r) return false;
  const inserted = await db
    .insert(fitFeedback)
    .values({
      reservationId: r.id,
      result: input.result,
      dims: input.dims ?? null,
      comment: input.comment ?? null,
    })
    .onConflictDoNothing()
    .returning({ id: fitFeedback.reservationId });
  return inserted.length > 0;
}

/**
 * Cleanup: expires every due active reservation and frees its item. Items are locked
 * one at a time (item-first lock order). Returns how many reservations expired.
 */
export async function expireDue(db: Db, now = new Date(), batch = 200): Promise<number> {
  const due = await db
    .select({ itemId: reservations.itemId })
    .from(reservations)
    .where(and(eq(reservations.status, 'active'), lte(reservations.expiresAt, now)))
    .orderBy(reservations.expiresAt)
    .limit(batch);
  let count = 0;
  for (const { itemId } of due) {
    count += await db.transaction(async (tx) => {
      await tx.select({ id: items.id }).from(items).where(eq(items.id, itemId)).for('update');
      return expireForItem(tx, itemId, now);
    });
  }
  return count;
}

/** Runs expireDue in batches until nothing is left (for the worker and page-load sweeps). */
export async function expireAllDue(db: Db, now = new Date(), batch = 200): Promise<number> {
  let total = 0;
  for (;;) {
    const n = await expireDue(db, now, batch);
    total += n;
    if (n < batch) return total;
  }
}

/** Items a seeker may be matched with: available, or reserved with only overdue holds. */
export function matchableCondition(now = new Date()): SQL {
  return sql`(${items.status} = 'available' or (${items.status} = 'reserved' and not exists (
    select 1 from ${reservations} r where r.item_id = ${items.id}
      and r.status = 'active' and r.expires_at > ${now.toISOString()}::timestamptz
  )))`;
}

export interface HubReservation {
  id: string;
  expiresAt: Date;
  seekerName: string | null;
  category: (typeof items.$inferSelect)['category'];
  sizeLabel: string;
  hubName: string;
}

/** Active reservations (including overdue ones) in the staff member's hubs, soonest first. */
export async function listForHub(db: Db, scope: HubScope, limit = 100): Promise<HubReservation[]> {
  if (scope !== 'all' && scope.hubIds.length === 0) return [];
  return db
    .select({
      id: reservations.id,
      expiresAt: reservations.expiresAt,
      seekerName: user.name,
      category: items.category,
      sizeLabel: items.sizeLabel,
      hubName: hubs.name,
    })
    .from(reservations)
    .innerJoin(items, eq(items.id, reservations.itemId))
    .innerJoin(hubs, eq(hubs.id, items.hubId))
    .leftJoin(user, eq(user.id, reservations.seekerId))
    .where(
      and(
        eq(reservations.status, 'active'),
        scope === 'all' ? undefined : inArray(items.hubId, [...scope.hubIds]),
      ),
    )
    .orderBy(reservations.expiresAt)
    .limit(limit);
}
