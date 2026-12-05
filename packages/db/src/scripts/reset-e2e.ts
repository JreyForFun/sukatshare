/**
 * Recreates the e2e database from scratch and applies migrations.
 * Connects to E2E_ADMIN_DATABASE_URL (a local DB the user can reach) to drop/create E2E_DB_NAME.
 * Guards: the name must end in "_e2e", differ from the admin DB, and the host must be local.
 */
import pg from 'pg';
import { createDb } from '../client';
import { migrateDb } from '../migrate';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

const adminUrl = new URL(
  process.env.E2E_ADMIN_DATABASE_URL ??
    'postgres://sukatshare:sukatshare_dev@localhost:5433/sukatshare',
);
const dbName = process.env.E2E_DB_NAME ?? 'sukatshare_e2e';
const adminDb = adminUrl.pathname.slice(1);

if (!/^[a-z][a-z0-9_]*_e2e$/.test(dbName)) {
  throw new Error(`E2E_DB_NAME must be lowercase and end in "_e2e" (got "${dbName}")`);
}
if (dbName === adminDb) throw new Error('E2E_DB_NAME must differ from the admin database');
if (!LOCAL_HOSTS.has(adminUrl.hostname) && process.env.CI !== 'true') {
  throw new Error(`refusing to reset a database on non-local host ${adminUrl.hostname}`);
}

const quoted = `"${dbName}"`;
const admin = new pg.Client({ connectionString: adminUrl.toString() });
await admin.connect();
try {
  await admin.query(`drop database if exists ${quoted} with (force)`);
  await admin.query(`create database ${quoted}`);
} finally {
  await admin.end();
}

const url = new URL(adminUrl);
url.pathname = `/${dbName}`;
const handle = await createDb({ driver: 'pg', url: url.toString() });
try {
  await migrateDb(handle);
  process.stdout.write(`e2e database ${dbName} reset and migrated\n`);
} finally {
  await handle.close();
}
