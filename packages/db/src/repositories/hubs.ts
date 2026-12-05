import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../client';
import { hubStaff, hubs, user } from '../schema/index';

export type Hub = typeof hubs.$inferSelect;
export type NewHub = typeof hubs.$inferInsert;

export async function createHub(db: Db, input: NewHub): Promise<Hub> {
  const [row] = await db.insert(hubs).values(input).returning();
  if (!row) throw new Error('createHub: insert returned no row');
  return row;
}

export async function getHub(db: Db, id: string): Promise<Hub | undefined> {
  const [row] = await db.select().from(hubs).where(eq(hubs.id, id)).limit(1);
  return row;
}

export async function listHubs(db: Db, opts: { activeOnly?: boolean } = {}): Promise<Hub[]> {
  const query = db.select().from(hubs).orderBy(asc(hubs.name));
  return opts.activeOnly ? query.where(eq(hubs.active, true)) : query;
}

export async function updateHub(
  db: Db,
  id: string,
  patch: Partial<Omit<NewHub, 'id'>>,
): Promise<Hub | undefined> {
  const [row] = await db.update(hubs).set(patch).where(eq(hubs.id, id)).returning();
  return row;
}

export async function assignStaff(db: Db, hubId: string, userId: string): Promise<void> {
  await db.insert(hubStaff).values({ hubId, userId }).onConflictDoNothing();
}

export async function removeStaff(db: Db, hubId: string, userId: string): Promise<void> {
  await db.delete(hubStaff).where(and(eq(hubStaff.hubId, hubId), eq(hubStaff.userId, userId)));
}

export async function hubIdsForStaff(db: Db, userId: string): Promise<string[]> {
  const rows = await db
    .select({ hubId: hubStaff.hubId })
    .from(hubStaff)
    .where(eq(hubStaff.userId, userId));
  return rows.map((r) => r.hubId);
}

export interface StaffMember {
  userId: string;
  name: string;
  email: string;
}

/** Staff assigned to a hub (admin view). */
export async function listStaff(db: Db, hubId: string): Promise<StaffMember[]> {
  return db
    .select({ userId: user.id, name: user.name, email: user.email })
    .from(hubStaff)
    .innerJoin(user, eq(user.id, hubStaff.userId))
    .where(eq(hubStaff.hubId, hubId))
    .orderBy(asc(user.name));
}
