import { fileURLToPath } from 'node:url';
import type { DbHandle } from './client';

/** Kept out of the main entry so app bundlers never see the migrations folder URL. */
export const MIGRATIONS_DIR = fileURLToPath(new URL('../drizzle', import.meta.url));

export async function migrateDb(handle: DbHandle): Promise<void> {
  if (handle.driver === 'pglite') {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    await migrate(handle.native, { migrationsFolder: MIGRATIONS_DIR });
    return;
  }
  const { migrate } = await import('drizzle-orm/node-postgres/migrator');
  await migrate(handle.native, { migrationsFolder: MIGRATIONS_DIR });
}
