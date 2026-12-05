import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Db } from '../client';
import {
  auditLog,
  consents,
  donations,
  fitFeedback,
  items,
  measurementSets,
  notifications,
  reservations,
  seekerProfiles,
  user,
} from '../schema/index';

/** Everything stored about a user, for the self-service JSON export. */
export async function exportUserData(db: Db, userId: string) {
  const [account] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      locale: user.locale,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(eq(user.id, userId));
  const [profile] = await db.select().from(seekerProfiles).where(eq(seekerProfiles.userId, userId));
  const consentRows = await db.select().from(consents).where(eq(consents.userId, userId));
  const measurementRows = await db
    .select()
    .from(measurementSets)
    .where(eq(measurementSets.userId, userId))
    .orderBy(desc(measurementSets.createdAt));
  const reservationRows = await db
    .select({
      id: reservations.id,
      itemId: reservations.itemId,
      status: reservations.status,
      createdAt: reservations.createdAt,
      expiresAt: reservations.expiresAt,
      collectedAt: reservations.collectedAt,
    })
    .from(reservations)
    .where(eq(reservations.seekerId, userId));
  const reservationIds = reservationRows.map((r) => r.id);
  const feedbackRows = reservationIds.length
    ? await db.select().from(fitFeedback).where(inArray(fitFeedback.reservationId, reservationIds))
    : [];
  const donationRows = await db.select().from(donations).where(eq(donations.donorId, userId));
  const notificationRows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId));
  return {
    user: account,
    profile,
    consents: consentRows,
    measurementSets: measurementRows,
    reservations: reservationRows,
    feedback: feedbackRows,
    donations: donationRows,
    notifications: notificationRows,
  };
}
export type UserExport = Awaited<ReturnType<typeof exportUserData>>;

/**
 * Deletes a user account. Active reservations are cancelled and their items released,
 * free-text feedback is erased, and audit rows are re-keyed to an unlinkable token.
 * Personal tables cascade via foreign keys. Returns the token, or null if no such user.
 */
export async function deleteUserAccount(db: Db, userId: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [found] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for('update');
    if (!found) return null;
    const token = `deleted:${randomUUID()}`;

    const cancelled = await tx
      .update(reservations)
      .set({ status: 'cancelled' })
      .where(and(eq(reservations.seekerId, userId), eq(reservations.status, 'active')))
      .returning({ itemId: reservations.itemId });
    if (cancelled.length) {
      await tx
        .update(items)
        .set({ status: 'available' })
        .where(
          and(
            inArray(
              items.id,
              cancelled.map((c) => c.itemId),
            ),
            eq(items.status, 'reserved'),
          ),
        );
    }

    const mine = tx
      .select({ id: reservations.id })
      .from(reservations)
      .where(eq(reservations.seekerId, userId));
    await tx
      .update(fitFeedback)
      .set({ comment: null })
      .where(inArray(fitFeedback.reservationId, mine));

    await tx.update(auditLog).set({ actorId: token }).where(eq(auditLog.actorId, userId));
    await tx.update(auditLog).set({ entityId: token }).where(eq(auditLog.entityId, userId));
    await tx
      .update(auditLog)
      .set({ meta: sql`replace(${auditLog.meta}::text, ${userId}, ${token})::jsonb` })
      .where(sql`strpos(${auditLog.meta}::text, ${userId}) > 0`);
    await tx.insert(auditLog).values({
      actorId: token,
      action: 'account.delete',
      entity: 'user',
      entityId: token,
      meta: { cancelledReservations: cancelled.length },
    });

    await tx.delete(user).where(eq(user.id, userId));
    return token;
  });
}
