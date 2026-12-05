import { sql, type SQLWrapper } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import * as schema from './schema/index';

export type Schema = typeof schema;
/** Common supertype of node-postgres and PGlite databases (transactions are assignable too). */
export type Db = PgDatabase<PgQueryResultHKT, Schema>;

export type DbDriver = 'pg' | 'pglite';

interface HandleBase {
  /** Driver-agnostic view used by repositories. */
  db: Db;
  close: () => Promise<void>;
}
export type DbHandle =
  | (HandleBase & { driver: 'pglite'; native: PgliteDatabase<Schema> })
  | (HandleBase & { driver: 'pg'; native: NodePgDatabase<Schema> });

export interface CreateDbOptions {
  driver?: DbDriver;
  /** Postgres connection string (pg driver). */
  url?: string;
  /** PGlite data directory; omit for in-memory. */
  dataDir?: string;
  /** Called on idle-client pool errors (pg driver). Defaults to writing to stderr. */
  onPoolError?: (err: Error) => void;
}

const POOL_MAX = Number(process.env.DB_POOL_MAX ?? 10);
const CONNECT_TIMEOUT_MS = 5_000;
const IDLE_TIMEOUT_MS = 30_000;
const STATEMENT_TIMEOUT_MS = 15_000;
const IDLE_IN_TX_TIMEOUT_MS = 15_000;

function resolveDriver(value: string | undefined): DbDriver {
  if (value === undefined || value === '' || value === 'pg') return 'pg';
  if (value === 'pglite') return 'pglite';
  throw new Error(`Unknown DB_DRIVER "${value}" (expected "pg" or "pglite")`);
}

export async function createDb(options: CreateDbOptions = {}): Promise<DbHandle> {
  const driver = options.driver ?? resolveDriver(process.env.DB_DRIVER);
  if (driver === 'pglite') {
    const { PGlite } = await import('@electric-sql/pglite');
    const { drizzle } = await import('drizzle-orm/pglite');
    const dataDir = options.dataDir ?? process.env.PGLITE_DIR;
    const client = dataDir ? new PGlite(dataDir) : new PGlite();
    const native = drizzle({ client, schema, casing: 'snake_case' });
    return { driver, native, db: native, close: () => client.close() };
  }
  const url = options.url ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required when DB_DRIVER=pg');
  const { Pool } = await import('pg');
  const { drizzle } = await import('drizzle-orm/node-postgres');
  const pool = new Pool({
    connectionString: url,
    max: POOL_MAX,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
    statement_timeout: STATEMENT_TIMEOUT_MS,
    idle_in_transaction_session_timeout: IDLE_IN_TX_TIMEOUT_MS,
  });
  // An idle client error (e.g. Postgres restart) must not crash the process.
  pool.on(
    'error',
    options.onPoolError ?? ((err) => process.stderr.write(`pg pool error: ${err.message}\n`)),
  );
  const native = drizzle({ client: pool, schema, casing: 'snake_case' });
  return { driver, native, db: native, close: () => pool.end() };
}

/** Runs raw SQL and returns its rows (node-postgres and PGlite both expose `.rows`). */
export async function executeRows<T extends Record<string, unknown>>(
  db: Db,
  query: SQLWrapper,
): Promise<T[]> {
  const res: unknown = await db.execute(query);
  if (!res || typeof res !== 'object' || !Array.isArray((res as { rows?: unknown }).rows)) {
    throw new Error('executeRows: driver result has no rows array');
  }
  return (res as { rows: T[] }).rows;
}

/** Health probe: true when the database answers `select 1`. */
export async function pingDb(db: Db): Promise<boolean> {
  const rows = await executeRows<{ ok: number }>(db, sql`select 1 as ok`);
  return rows[0]?.ok === 1;
}
