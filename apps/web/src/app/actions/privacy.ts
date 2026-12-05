'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { privacyRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import type { FormState } from '@/lib/form-state';
import { requireUser } from '@/server/session';

const SESSION_COOKIES = ['better-auth.session_token', '__Secure-better-auth.session_token'];

/** Deletes the signed-in user's account after they type their email to confirm. */
export async function deleteAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser('/privacy');
  const confirm = String(formData.get('confirmEmail') ?? '')
    .trim()
    .toLowerCase();
  if (confirm !== user.email.toLowerCase()) {
    return { status: 'error', fieldErrors: { confirmEmail: 'confirmMismatch' } };
  }
  try {
    await privacyRepo.deleteUserAccount(await getDb(), user.id);
  } catch (err) {
    logger.error({ err }, 'account deletion failed');
    return { status: 'error', message: 'deleteFailed' };
  }
  const store = await cookies();
  for (const name of SESSION_COOKIES) store.delete(name);
  redirect('/?deleted=1');
}
