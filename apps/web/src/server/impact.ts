import 'server-only';
import { summarizeImpact, type ImpactSummary } from '@sukatshare/shared';
import { impactRepo, type ImpactData, type ImpactFilter } from '@sukatshare/db';
import { unstable_cache } from 'next/cache';
import { getDb } from '@/lib/db';

export const IMPACT_CACHE_TAG = 'impact';
const PUBLIC_IMPACT_TTL_S = 300;

export interface ImpactView {
  summary: ImpactSummary;
  data: ImpactData;
  demo: boolean;
}

export async function loadImpact(filter: ImpactFilter = {}): Promise<ImpactView> {
  const db = await getDb();
  const [data, settings, demo] = await Promise.all([
    impactRepo.impactCounts(db, filter),
    impactRepo.getSettings(db),
    impactRepo.isDemoData(db),
  ]);
  return { summary: summarizeImpact(data, settings), data, demo };
}

const DAY_MS = 86_400_000;

/** Start of a "last N days" window; undefined means all time. */
export function sinceDaysAgo(days: number | undefined, now: Date = new Date()): Date | undefined {
  return days === undefined ? undefined : new Date(now.getTime() - days * DAY_MS);
}

/** All-time numbers for the public page, cached so anonymous traffic does not hit the DB each time. */
export const loadPublicImpact = unstable_cache(() => loadImpact(), ['impact-public'], {
  revalidate: PUBLIC_IMPACT_TTL_S,
  tags: [IMPACT_CACHE_TAG],
});
