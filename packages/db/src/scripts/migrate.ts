import { createDb } from '../client';
import { migrateDb } from '../migrate';

const handle = await createDb();
try {
  await migrateDb(handle);
  process.stdout.write(`migrations applied (${handle.driver})\n`);
} finally {
  await handle.close();
}
