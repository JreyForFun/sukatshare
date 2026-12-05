import { and, eq, gte, sql, type SQL } from 'drizzle-orm';
import {
  CATEGORIES,
  DEFAULT_IMPACT_SETTINGS,
  type Category,
  type ImpactCounts,
  type ImpactSetting,
} from '@sukatshare/shared';
import type { Db } from '../client';
import {
  fitFeedback,
  hubs,
  impactSettings,
  impactSnapshots,
  items,
  reservations,
} from '../schema/index';

export interface ImpactFilter {
  /** Only count activity on or after this time. */
  since?: Date;
  hubId?: string;
}

export interface HubImpact {
  hubId: string;
  hubName: string;
  collected: number;
}

export interface MonthImpact {
  /** YYYY-MM (Asia/Manila). */
  month: string;
  collected: number;
}

export interface ImpactData extends ImpactCounts {
  byHub: HubImpact[];
  monthly: MonthImpact[];
}

const n = sql<number>`count(*)::int`;

/** Raw counts for the impact dashboard (one query per metric; all indexed). */
export async function impactCounts(db: Db, f: ImpactFilter = {}): Promise<ImpactData> {
  const hub: SQL | undefined = f.hubId ? eq(items.hubId, f.hubId) : undefined;
  const collectedWhere = and(
    eq(reservations.status, 'collected'),
    f.since ? gte(reservations.collectedAt, f.since) : undefined,
    hub,
  );
  const [byCategory, created, feedback, byHub, monthly] = await Promise.all([
    db
      .select({ category: items.category, n })
      .from(reservations)
      .innerJoin(items, eq(items.id, reservations.itemId))
      .where(collectedWhere)
      .groupBy(items.category),
    // Conversion uses one window: holds created in the period, and how many of them were collected.
    db
      .select({
        n,
        collected: sql<number>`count(*) filter (where ${reservations.status} = 'collected')::int`,
      })
      .from(reservations)
      .innerJoin(items, eq(items.id, reservations.itemId))
      .where(and(f.since ? gte(reservations.createdAt, f.since) : undefined, hub)),
    db
      .select({
        total: n,
        fits: sql<number>`count(*) filter (where ${fitFeedback.result} = 'fits')::int`,
      })
      .from(fitFeedback)
      .innerJoin(reservations, eq(reservations.id, fitFeedback.reservationId))
      .innerJoin(items, eq(items.id, reservations.itemId))
      .where(and(f.since ? gte(fitFeedback.createdAt, f.since) : undefined, hub)),
    db
      .select({ hubId: hubs.id, hubName: hubs.name, collected: n })
      .from(reservations)
      .innerJoin(items, eq(items.id, reservations.itemId))
      .innerJoin(hubs, eq(hubs.id, items.hubId))
      .where(collectedWhere)
      .groupBy(hubs.id, hubs.name)
      .orderBy(hubs.name),
    db
      .select({
        month: sql<string>`to_char(date_trunc('month', ${reservations.collectedAt} at time zone 'Asia/Manila'), 'YYYY-MM')`,
        collected: n,
      })
      .from(reservations)
      .innerJoin(items, eq(items.id, reservations.itemId))
      .where(collectedWhere)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
  ]);
  const collectedByCategory: Partial<Record<Category, number>> = {};
  for (const r of byCategory) collectedByCategory[r.category] = r.n;
  return {
    collectedByCategory,
    reservationsCreated: created[0]?.n ?? 0,
    reservationsCollected: created[0]?.collected ?? 0,
    feedbackTotal: feedback[0]?.total ?? 0,
    feedbackFits: feedback[0]?.fits ?? 0,
    byHub,
    monthly,
  };
}

/** Per-category estimates: stored rows, falling back to the shared defaults. */
export async function getSettings(db: Db): Promise<Record<Category, ImpactSetting>> {
  const rows = await db.select().from(impactSettings);
  const out: Record<Category, ImpactSetting> = { ...DEFAULT_IMPACT_SETTINGS };
  for (const r of rows) {
    out[r.category] = { avgWeightKg: r.avgWeightKg, avgNewPricePhp: r.avgNewPricePhp };
  }
  return out;
}

export async function saveSettings(
  db: Db,
  settings: Readonly<Record<Category, ImpactSetting>>,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const category of CATEGORIES) {
      const s = settings[category];
      await tx
        .insert(impactSettings)
        .values({ category, ...s })
        .onConflictDoUpdate({ target: impactSettings.category, set: { ...s } });
    }
  });
}

export async function saveSnapshot(
  db: Db,
  day: string,
  data: Record<string, unknown>,
): Promise<void> {
  await db
    .insert(impactSnapshots)
    .values({ day, data })
    .onConflictDoUpdate({ target: impactSnapshots.day, set: { data } });
}

export async function latestSnapshot(db: Db) {
  const [row] = await db
    .select()
    .from(impactSnapshots)
    .orderBy(sql`${impactSnapshots.day} desc`)
    .limit(1);
  return row;
}

/** True when the data is the seeded demo set (demo hubs are named "... (demo)"). */
export async function isDemoData(db: Db): Promise<boolean> {
  const [row] = await db
    .select({ n })
    .from(hubs)
    .where(sql`${hubs.name} like '%(demo)'`);
  return (row?.n ?? 0) > 0;
}
