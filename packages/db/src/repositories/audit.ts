import { desc, lt } from 'drizzle-orm';
import type { Db } from '../client';
import { auditLog } from '../schema/index';

export type AuditEntry = typeof auditLog.$inferSelect;

export async function audit(
  db: Db,
  actorId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  meta: Record<string, unknown> = {},
): Promise<void> {
  await db.insert(auditLog).values({ actorId, action, entity, entityId, meta });
}

/** Keyset pagination (newest first). Pass the last id from the previous page as `beforeId`. */
export async function listAudit(
  db: Db,
  opts: { limit?: number; beforeId?: number } = {},
): Promise<AuditEntry[]> {
  const limit = Math.min(opts.limit ?? 50, 200);
  return db
    .select()
    .from(auditLog)
    .where(opts.beforeId === undefined ? undefined : lt(auditLog.id, opts.beforeId))
    .orderBy(desc(auditLog.id))
    .limit(limit);
}
