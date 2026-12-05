import 'server-only';
import { createDb, type Db, type DbHandle } from '@sukatshare/db';
import { logger } from './logger';

const globalForDb = globalThis as unknown as { __sukatshareDb?: Promise<DbHandle> };

/** Process-wide database handle (reused across dev hot reloads). A failed connect is not cached. */
export function getDbHandle(): Promise<DbHandle> {
  globalForDb.__sukatshareDb ??= createDb({
    onPoolError: (err) => logger.error({ err }, 'pg pool error'),
  }).catch((err: unknown) => {
    globalForDb.__sukatshareDb = undefined;
    throw err;
  });
  return globalForDb.__sukatshareDb;
}

export async function getDb(): Promise<Db> {
  return (await getDbHandle()).db;
}
