import { summarizeImpact } from '@sukatshare/shared';
import type { Db } from './client';
import * as impactRepo from './repositories/impact';
import * as notificationsRepo from './repositories/notifications';
import * as reservationsRepo from './repositories/reservations';

/** Background jobs, shared by the pg-boss worker and the cron route (hosts without a worker). */

/** Expires holds that ran out and frees their items. */
export function expireReservations(db: Db, now = new Date()): Promise<number> {
  return reservationsRepo.expireAllDue(db, now);
}

/** In-app reminder 12 hours before a hold ends (once per reservation). */
export function pickupReminders(db: Db, now = new Date()): Promise<number> {
  return notificationsRepo.createPickupReminders(db, now, 12);
}

/** Calendar day in the Philippines (UTC+8, no DST), used as the snapshot key. */
export function manilaDay(now: Date): string {
  return new Date(now.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
}

/** Stores today's all-time impact summary (idempotent per day). Returns the day key. */
export async function impactSnapshot(db: Db, now = new Date()): Promise<string> {
  const [counts, settings] = await Promise.all([
    impactRepo.impactCounts(db),
    impactRepo.getSettings(db),
  ]);
  const day = manilaDay(now);
  await impactRepo.saveSnapshot(db, day, {
    ...summarizeImpact(counts, settings),
    byHub: counts.byHub,
  });
  return day;
}
