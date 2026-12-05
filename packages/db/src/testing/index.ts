import { createDb, type DbHandle } from '../client';
export type { DbHandle } from '../client';
import { migrateDb } from '../migrate';

/** Fresh in-memory PGlite database with all migrations applied. */
export async function createTestDb(): Promise<DbHandle> {
  const handle = await createDb({ driver: 'pglite' });
  await migrateDb(handle);
  return handle;
}

let counter = 0;
/** Inserts a minimal user row and returns its id. */
export async function insertTestUser(
  handle: DbHandle,
  overrides: Partial<{
    id: string;
    role: 'seeker' | 'donor' | 'hub_staff' | 'admin';
    email: string;
  }> = {},
): Promise<string> {
  const { user } = await import('../schema/index');
  counter += 1;
  const id = overrides.id ?? `test-user-${counter}-${Math.random().toString(36).slice(2, 8)}`;
  await handle.db.insert(user).values({
    id,
    name: `Test ${counter}`,
    email: overrides.email ?? `${id}@example.test`,
    role: overrides.role ?? 'seeker',
  });
  return id;
}
