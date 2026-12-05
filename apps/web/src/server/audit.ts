import 'server-only';
import { auditRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';

/** Writes an audit row. Failures are logged, never thrown, so they cannot break the user flow. */
export async function audit(
  actorId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  meta: Record<string, unknown> = {},
): Promise<void> {
  try {
    await auditRepo.audit(await getDb(), actorId, action, entity, entityId, meta);
  } catch (err) {
    logger.error({ err, actorId, action, entity, entityId }, 'audit write failed');
  }
}
