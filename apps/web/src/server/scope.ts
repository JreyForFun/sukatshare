import 'server-only';
import { hubsRepo, type HubScope } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import type { SessionUser } from './session';

/** Hubs a user may manage: admins see all, staff see their assigned hubs, others none. */
export async function hubScopeFor(user: SessionUser): Promise<HubScope> {
  if (user.role === 'admin') return 'all';
  if (user.role !== 'hub_staff') return { hubIds: [] };
  return { hubIds: await hubsRepo.hubIdsForStaff(await getDb(), user.id) };
}

export function inScope(scope: HubScope, hubId: string): boolean {
  return scope === 'all' || scope.hubIds.includes(hubId);
}
