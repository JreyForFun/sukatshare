import { and, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import {
  parseGarmentMeasurements,
  type Audience,
  type Category,
  type ItemStatus,
} from '@sukatshare/shared';
import type { Db } from '../client';
import { items } from '../schema/index';

export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;

/** Hubs the caller may act on. Staff pass their hub ids; admins pass 'all'. */
export type HubScope = { hubIds: readonly string[] } | 'all';

/** Fields staff may edit directly. Status changes go through dedicated functions. */
export type ItemDetailsPatch = Partial<
  Pick<
    NewItem,
    | 'category'
    | 'audience'
    | 'schoolName'
    | 'style'
    | 'sizeLabel'
    | 'sleeve'
    | 'condition'
    | 'measurements'
    | 'photoKey'
    | 'donationId'
    | 'notes'
  >
>;

export class InvalidGarmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidGarmentError';
  }
}

function assertValidGarment(category: Category, sleeve: NewItem['sleeve'], dims: unknown) {
  const parsed = parseGarmentMeasurements(category, sleeve, dims);
  if (!parsed.success) {
    throw new InvalidGarmentError(parsed.error.issues.map((i) => i.message).join('; '));
  }
  return parsed.data;
}

function scopeCondition(scope: HubScope): SQL | undefined {
  if (scope === 'all') return undefined;
  // An empty scope must match nothing (fail closed).
  return scope.hubIds.length ? inArray(items.hubId, [...scope.hubIds]) : sql`false`;
}

export async function createItem(db: Db, input: NewItem): Promise<Item> {
  const measurements = assertValidGarment(input.category, input.sleeve, input.measurements);
  const [row] = await db
    .insert(items)
    .values({ ...input, measurements })
    .returning();
  if (!row) throw new Error('createItem: insert returned no row');
  return row;
}

/** Public item read (item details are not sensitive). */
export async function getItem(db: Db, id: string): Promise<Item | undefined> {
  const [row] = await db.select().from(items).where(eq(items.id, id)).limit(1);
  return row;
}

/** Item read limited to the caller's hubs. */
export async function getItemInScope(
  db: Db,
  id: string,
  scope: HubScope,
): Promise<Item | undefined> {
  const [row] = await db
    .select()
    .from(items)
    .where(and(eq(items.id, id), scopeCondition(scope)))
    .limit(1);
  return row;
}

export interface ItemFilter {
  status?: ItemStatus[];
  categories?: Category[];
  audiences?: Audience[];
  hubId?: string;
  donationId?: string;
  limit?: number;
  offset?: number;
}

export async function listItems(db: Db, scope: HubScope, filter: ItemFilter = {}): Promise<Item[]> {
  const conds: (SQL | undefined)[] = [scopeCondition(scope)];
  if (filter.status) conds.push(inArray(items.status, filter.status));
  if (filter.categories) conds.push(inArray(items.category, filter.categories));
  if (filter.audiences) conds.push(inArray(items.audience, filter.audiences));
  if (filter.hubId) conds.push(eq(items.hubId, filter.hubId));
  if (filter.donationId) conds.push(eq(items.donationId, filter.donationId));
  return db
    .select()
    .from(items)
    .where(and(...conds))
    .orderBy(desc(items.intakeAt), desc(items.id))
    .limit(Math.min(filter.limit ?? 100, 500))
    .offset(filter.offset ?? 0);
}

/** Item statuses whose details may still change (reserved/collected items were already matched). */
export const EDITABLE_STATUSES = ['available', 'withdrawn'] as const;

/**
 * Edits item details within scope; re-validates measurements against the final category/sleeve.
 * Returns undefined when the item is missing, out of scope, or no longer editable.
 */
export async function updateItemDetails(
  db: Db,
  id: string,
  scope: HubScope,
  patch: ItemDetailsPatch,
): Promise<Item | undefined> {
  const current = await getItemInScope(db, id, scope);
  if (!current || !(EDITABLE_STATUSES as readonly string[]).includes(current.status))
    return undefined;
  const category = patch.category ?? current.category;
  const sleeve = patch.sleeve ?? current.sleeve;
  const measurements = assertValidGarment(
    category,
    sleeve,
    patch.measurements ?? current.measurements,
  );
  const [row] = await db
    .update(items)
    .set({ ...patch, measurements })
    .where(
      and(eq(items.id, id), inArray(items.status, [...EDITABLE_STATUSES]), scopeCondition(scope)),
    )
    .returning();
  return row;
}

/** Withdraws an available item within scope. Returns undefined if not found or not available. */
export async function withdrawItem(db: Db, id: string, scope: HubScope): Promise<Item | undefined> {
  const [row] = await db
    .update(items)
    .set({ status: 'withdrawn' })
    .where(and(eq(items.id, id), eq(items.status, 'available'), scopeCondition(scope)))
    .returning();
  return row;
}
