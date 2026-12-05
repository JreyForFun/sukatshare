import 'server-only';
import { redirect } from 'next/navigation';
import { seekersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { requireRole, type SessionUser } from './session';

/**
 * Seeker pages that collect measurements need the onboarding profile, which is where
 * measurement consent (and guardian consent for minors) is recorded.
 */
export async function requireOnboardedSeeker(next: string): Promise<SessionUser> {
  const user = await requireRole(['seeker'], next);
  if (!(await seekersRepo.getProfile(await getDb(), user.id))) redirect('/onboarding');
  return user;
}
