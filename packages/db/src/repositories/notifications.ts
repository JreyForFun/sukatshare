import { and, asc, desc, eq, gt, inArray, isNull, lte, sql } from 'drizzle-orm';
import { NOTIFICATION_KINDS } from '@sukatshare/shared';
import type { Db } from '../client';
import { items, notifications, reservations } from '../schema/index';

export type Notification = typeof notifications.$inferSelect;

export async function listForUser(db: Db, userId: string, limit = 30): Promise<Notification[]> {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function unreadCount(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        isNull(notifications.readAt),
        inArray(notifications.kind, [...NOTIFICATION_KINDS]),
      ),
    );
  return row?.n ?? 0;
}

export async function markAllRead(db: Db, userId: string, now = new Date()): Promise<number> {
  const rows = await db
    .update(notifications)
    .set({ readAt: now })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
    .returning({ id: notifications.id });
  return rows.length;
}

/**
 * In-app reminder for active holds ending within `withinHours`, once per reservation.
 * Returns how many reminders were created.
 */
export async function createPickupReminders(
  db: Db,
  now = new Date(),
  withinHours = 12,
): Promise<number> {
  const soon = new Date(now.getTime() + withinHours * 3_600_000);
  const due = await db
    .select({
      reservationId: reservations.id,
      seekerId: reservations.seekerId,
      expiresAt: reservations.expiresAt,
      category: items.category,
    })
    .from(reservations)
    .innerJoin(items, eq(items.id, reservations.itemId))
    .where(
      and(
        eq(reservations.status, 'active'),
        gt(reservations.expiresAt, now),
        lte(reservations.expiresAt, soon),
        sql`not exists (select 1 from ${notifications} n
          where n.kind = 'pickup.reminder' and n.payload->>'reservationId' = ${reservations.id}::text)`,
      ),
    )
    .orderBy(asc(reservations.expiresAt))
    .limit(500);
  const rows = due.flatMap((d) =>
    d.seekerId
      ? [
          {
            userId: d.seekerId,
            kind: 'pickup.reminder',
            payload: {
              reservationId: d.reservationId,
              category: d.category,
              expiresAt: d.expiresAt.toISOString(),
            },
          },
        ]
      : [],
  );
  if (!rows.length) return 0;
  const inserted = await db
    .insert(notifications)
    .values(rows)
    .onConflictDoNothing()
    .returning({ id: notifications.id });
  return inserted.length;
}
