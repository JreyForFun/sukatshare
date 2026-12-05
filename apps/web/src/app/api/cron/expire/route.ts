import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { expireReservations, pickupReminders } from '@sukatshare/db/jobs';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';

/**
 * For hosts without the worker (e.g. a platform cron): expires overdue holds and sends
 * pickup reminders. Requires `POST` with `Authorization: Bearer <CRON_SECRET>` (32+ chars).
 */
const MIN_SECRET_LENGTH = 32;
const digest = (s: string): Buffer => createHash('sha256').update(s).digest();

/** Compares fixed-length digests so neither content nor length leaks through timing. */
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    logger.warn('CRON_SECRET is unset or shorter than 32 characters; cron calls are refused');
    return false;
  }
  const given = digest(req.headers.get('authorization') ?? '');
  return timingSafeEqual(given, digest(`Bearer ${secret}`));
}

async function run(req: NextRequest): Promise<NextResponse> {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    const db = await getDb();
    const now = new Date();
    const expired = await expireReservations(db, now);
    const reminders = await pickupReminders(db, now);
    return NextResponse.json({ expired, reminders }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    logger.error({ err }, 'cron expire failed');
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}

export const POST = run;
export const dynamic = 'force-dynamic';
