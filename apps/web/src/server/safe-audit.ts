import 'server-only';
import { logger } from '@/lib/logger';
import { audit } from './audit';

/** Audit failures are logged but never undo or fail a completed action. */
export async function safeAudit(...args: Parameters<typeof audit>): Promise<void> {
  try {
    await audit(...args);
  } catch (err) {
    logger.error({ err, action: args[1] }, 'audit failed');
  }
}
