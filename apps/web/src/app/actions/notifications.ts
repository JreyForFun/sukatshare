'use server';

import { revalidatePath } from 'next/cache';
import { notificationsRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { requireUser } from '@/server/session';

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser('/me/notifications');
  try {
    await notificationsRepo.markAllRead(await getDb(), user.id);
  } catch (err) {
    logger.error({ err }, 'mark notifications read failed');
  }
  revalidatePath('/', 'layout');
}
