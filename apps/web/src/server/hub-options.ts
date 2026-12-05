import 'server-only';
import { donationsRepo, hubsRepo, type HubScope } from '@sukatshare/db';
import { getDb } from '@/lib/db';

const RECENT_RECEIVED_MS = 30 * 24 * 3600 * 1000;

/** Hubs (and open pledges) the caller can add items to. */
export async function intakeOptions(scope: HubScope) {
  const db = await getDb();
  const all = await hubsRepo.listHubs(db, { activeOnly: true });
  const hubs = all
    .filter((h) => scope === 'all' || scope.hubIds.includes(h.id))
    .map((h) => ({ id: h.id, name: h.name }));
  const pledges = await donationsRepo.listInScope(db, scope, { status: ['pledged', 'received'] });
  const cutoff = Date.now() - RECENT_RECEIVED_MS;
  const donations = pledges
    .filter((d) => d.status === 'pledged' || (d.receivedAt?.getTime() ?? 0) >= cutoff)
    .map((d) => ({
      id: d.id,
      hubId: d.hubId,
      label: `${d.description.slice(0, 60)} (${d.createdAt.toISOString().slice(0, 10)})`,
    }));
  return { hubs, donations };
}
