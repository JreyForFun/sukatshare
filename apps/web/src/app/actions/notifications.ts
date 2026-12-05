'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { notificationsRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { requireUser } from '@/server/session';

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser('/me/notifications');
  let ok = true;
  try {
    await notificationsRepo.markAllRead(await getDb(), user.id);
  } catch (err) {
    ok = false;
    logger.error({ err }, 'mark notifications read failed');
  }
  revalidatePath('/', 'layout');
  // The button disappears afterwards, so the page shows (and focuses) the result.
  redirect(`/me/notifications?read=${ok ? 'done' : 'failed'}`);
}
