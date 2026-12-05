import pg from 'pg';

const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  'postgres://sukatshare:sukatshare_dev@localhost:5433/sukatshare_e2e';

/** Test-only: change a user's role directly in the e2e database. */
export async function setRoleByEmail(email: string, role: 'admin' | 'hub_staff'): Promise<void> {
  const client = new pg.Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    const res = await client.query('update "user" set role = $1 where email = $2', [role, email]);
    if (res.rowCount !== 1) throw new Error(`no user with email ${email}`);
  } finally {
    await client.end();
  }
}
