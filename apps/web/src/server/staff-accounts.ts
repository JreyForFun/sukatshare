import 'server-only';
import { hubsRepo, usersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { getAuth } from './auth';

export type CreateStaffResult = { ok: true; userId: string } | { ok: false; error: 'emailTaken' };

/**
 * Creates a hub staff account with a password and assigns it to a hub, without signing
 * the admin in as the new user (uses Better Auth's internal adapter, like its admin plugin).
 */
export async function createStaffAccount(input: {
  name: string;
  email: string;
  password: string;
  hubId: string;
}): Promise<CreateStaffResult> {
  const db = await getDb();
  if (await usersRepo.getUserByEmail(db, input.email)) return { ok: false, error: 'emailTaken' };
  const ctx = await (await getAuth()).$context;
  const hash = await ctx.password.hash(input.password);
  const user = await ctx.internalAdapter.createUser(
    {
      name: input.name,
      email: input.email,
      role: 'hub_staff',
    },
    { method: 'admin' },
  );
  try {
    await ctx.internalAdapter.linkAccount({
      providerId: 'credential',
      accountId: user.id,
      password: hash,
      userId: user.id,
    });
    // createUser ignores input:false fields on some versions; set the role explicitly.
    await usersRepo.setRole(db, user.id, 'hub_staff');
    await hubsRepo.assignStaff(db, input.hubId, user.id);
  } catch (err) {
    // Compensate: never leave a half-created account (no password, or no hub).
    await ctx.internalAdapter.deleteUser(user.id).catch((cleanupErr: unknown) => {
      logger.error({ err: cleanupErr, userId: user.id }, 'staff account cleanup failed');
    });
    throw err;
  }
  return { ok: true, userId: user.id };
}
