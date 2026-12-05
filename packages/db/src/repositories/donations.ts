import { and, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { DonationStatus } from '@sukatshare/shared';
import type { Db } from '../client';
import { donations, hubs } from '../schema/index';
import type { HubScope } from './items';

export type Donation = typeof donations.$inferSelect;
export type DonationWithHub = Donation & { hubName: string };

export class InactiveHubError extends Error {
  constructor() {
    super('hub is not active');
    this.name = 'InactiveHubError';
  }
}

function scopeCondition(scope: HubScope): SQL | undefined {
  if (scope === 'all') return undefined;
  return scope.hubIds.length ? inArray(donations.hubId, [...scope.hubIds]) : sql`false`;
}

export interface PledgeInput {
  donorId: string;
  hubId: string;
  description: string;
  estItems: number;
}

/** Records a donor pledge to an active hub. */
export async function createPledge(db: Db, input: PledgeInput): Promise<Donation> {
  const [hub] = await db
    .select({ active: hubs.active })
    .from(hubs)
    .where(eq(hubs.id, input.hubId))
    .limit(1);
  if (!hub?.active) throw new InactiveHubError();
  const [row] = await db.insert(donations).values(input).returning();
  if (!row) throw new Error('createPledge: insert returned no row');
  return row;
}

const withHub = {
  id: donations.id,
  donorId: donations.donorId,
  hubId: donations.hubId,
  description: donations.description,
  estItems: donations.estItems,
  status: donations.status,
  createdAt: donations.createdAt,
  receivedAt: donations.receivedAt,
  hubName: hubs.name,
} as const;

export async function listForDonor(db: Db, donorId: string): Promise<DonationWithHub[]> {
  return db
    .select(withHub)
    .from(donations)
    .innerJoin(hubs, eq(hubs.id, donations.hubId))
    .where(eq(donations.donorId, donorId))
    .orderBy(desc(donations.createdAt), desc(donations.id))
    .limit(100);
}

export async function listInScope(
  db: Db,
  scope: HubScope,
  filter: { status?: DonationStatus[] } = {},
): Promise<DonationWithHub[]> {
  return db
    .select(withHub)
    .from(donations)
    .innerJoin(hubs, eq(hubs.id, donations.hubId))
    .where(
      and(
        scopeCondition(scope),
        filter.status ? inArray(donations.status, filter.status) : undefined,
      ),
    )
    .orderBy(desc(donations.createdAt), desc(donations.id))
    .limit(200);
}

export async function getInScope(
  db: Db,
  id: string,
  scope: HubScope,
): Promise<Donation | undefined> {
  const [row] = await db
    .select()
    .from(donations)
    .where(and(eq(donations.id, id), scopeCondition(scope)))
    .limit(1);
  return row;
}

/** Staff mark a pledged donation as received. Undefined when not found, out of scope or not pledged. */
export async function markReceived(
  db: Db,
  id: string,
  scope: HubScope,
): Promise<Donation | undefined> {
  const [row] = await db
    .update(donations)
    .set({ status: 'received', receivedAt: new Date() })
    .where(and(eq(donations.id, id), eq(donations.status, 'pledged'), scopeCondition(scope)))
    .returning();
  return row;
}

/** A donor cancels their own pledge while it is still pledged. */
export async function cancelPledge(
  db: Db,
  id: string,
  donorId: string,
): Promise<Donation | undefined> {
  const [row] = await db
    .update(donations)
    .set({ status: 'cancelled' })
    .where(
      and(eq(donations.id, id), eq(donations.donorId, donorId), eq(donations.status, 'pledged')),
    )
    .returning();
  return row;
}
