import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Audience, Category } from '@sukatshare/shared';
import type { Db } from '../client';
import { hubs, items } from '../schema/index';
import { matchableCondition } from './reservations';

export interface MatchCandidate {
  id: string;
  hubId: string;
  hubName: string;
  hubCity: string;
  category: Category;
  audience: Audience;
  sleeve: (typeof items.$inferSelect)['sleeve'];
  sizeLabel: string;
  condition: (typeof items.$inferSelect)['condition'];
  style: (typeof items.$inferSelect)['style'];
  schoolName: string | null;
  photoKey: string | null;
  measurements: (typeof items.$inferSelect)['measurements'];
}

export interface CandidateFilter {
  audiences?: readonly Audience[];
  categories?: readonly Category[];
  hubId?: string;
}

const MAX_CANDIDATES = 1000;

/** Items a seeker could reserve now (in active hubs). Scoring happens in the fit engine. */
export async function listCandidates(
  db: Db,
  filter: CandidateFilter = {},
  now = new Date(),
): Promise<MatchCandidate[]> {
  return db
    .select({
      id: items.id,
      hubId: items.hubId,
      hubName: hubs.name,
      hubCity: hubs.city,
      category: items.category,
      audience: items.audience,
      sleeve: items.sleeve,
      sizeLabel: items.sizeLabel,
      condition: items.condition,
      style: items.style,
      schoolName: items.schoolName,
      photoKey: items.photoKey,
      measurements: items.measurements,
    })
    .from(items)
    .innerJoin(hubs, eq(hubs.id, items.hubId))
    .where(
      and(
        eq(hubs.active, true),
        matchableCondition(now),
        filter.audiences?.length ? inArray(items.audience, [...filter.audiences]) : undefined,
        filter.categories?.length ? inArray(items.category, [...filter.categories]) : undefined,
        filter.hubId ? eq(items.hubId, filter.hubId) : undefined,
      ),
    )
    .orderBy(desc(items.intakeAt), items.id)
    .limit(MAX_CANDIDATES);
}

/** One matchable item with hub details (for the item detail page). */
export async function getCandidate(
  db: Db,
  itemId: string,
  now = new Date(),
): Promise<(MatchCandidate & { hubAddress: string; hubHours: string }) | undefined> {
  const [row] = await db
    .select({
      id: items.id,
      hubId: items.hubId,
      hubName: hubs.name,
      hubCity: hubs.city,
      hubAddress: hubs.address,
      hubHours: hubs.hours,
      category: items.category,
      audience: items.audience,
      sleeve: items.sleeve,
      sizeLabel: items.sizeLabel,
      condition: items.condition,
      style: items.style,
      schoolName: items.schoolName,
      photoKey: items.photoKey,
      measurements: items.measurements,
    })
    .from(items)
    .innerJoin(hubs, eq(hubs.id, items.hubId))
    .where(and(eq(items.id, itemId), eq(hubs.active, true), matchableCondition(now)))
    .limit(1);
  return row;
}
