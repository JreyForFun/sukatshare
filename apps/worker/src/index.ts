import { PgBoss } from 'pg-boss';
import pino from 'pino';
import { createDb } from '@sukatshare/db';
import { expireReservations, impactSnapshot, pickupReminders } from '@sukatshare/db/jobs';

/**
 * Background worker (pg-boss on the app's Postgres):
 * - expire-reservations: every 10 minutes
 * - pickup-reminder: every 15 minutes (in-app notice 12 h before a hold ends)
 * - impact-snapshot: daily at 01:00 Manila time
 * Hosts without a worker can call /api/cron/expire instead.
 */
const log = pino({ base: { app: 'sukatshare-worker' }, level: process.env.LOG_LEVEL ?? 'info' });
const TZ = 'Asia/Manila';
const STOP_TIMEOUT_MS = 30_000;

const JOBS = [
  { name: 'expire-reservations', cron: '*/10 * * * *', run: expireReservations },
  { name: 'pickup-reminder', cron: '*/15 * * * *', run: pickupReminders },
  { name: 'impact-snapshot', cron: '0 1 * * *', run: impactSnapshot },
] as const;

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const db = await createDb({
    driver: 'pg',
    url,
    onPoolError: (err) => log.error({ err }, 'pool error'),
  });
  const boss = new PgBoss(url);
  boss.on('error', (err) => log.error({ err }, 'pg-boss error'));
  await boss.start();

  for (const job of JOBS) {
    await boss.createQueue(job.name);
    await boss.schedule(job.name, job.cron, null, { tz: TZ });
    await boss.work(job.name, async () => {
      const started = Date.now();
      try {
        const result = await job.run(db.db, new Date());
        log.info({ job: job.name, result, ms: Date.now() - started }, 'job done');
      } catch (err) {
        log.error({ err, job: job.name }, 'job failed');
        throw err; // let pg-boss retry
      }
    });
  }
  log.info({ jobs: JOBS.map((j) => j.name) }, 'worker started');

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    log.info({ signal }, 'shutting down');
    try {
      await boss.stop({ graceful: true, timeout: STOP_TIMEOUT_MS });
      await db.close();
      process.exit(0);
    } catch (err) {
      log.error({ err }, 'shutdown failed');
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err: unknown) => {
  log.fatal({ err }, 'worker failed to start');
  process.exit(1);
});
