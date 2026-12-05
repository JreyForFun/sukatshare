import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { BODY_DIMS } from '@sukatshare/shared';
import { measurementsRepo } from '@sukatshare/db';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { decryptMeasurements } from '@/server/measurement-crypto';
import { requireRole } from '@/server/session';
import { FocusOnMount } from '@/components/forms/focus-on-mount';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('measurements'))('title') };
}

export default async function MeasurementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole(['seeker'], '/me/measurements');
  const saved = (await searchParams).saved === '1';
  const row = await measurementsRepo.latestSet(await getDb(), user.id);
  let payload = null;
  if (row) {
    try {
      payload = decryptMeasurements(user.id, row);
    } catch (err) {
      logger.error({ err, setId: row.id }, 'measurement decrypt failed');
    }
  }
  const t = await getTranslations('measurements');
  const tm = await getTranslations('measure');
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {saved ? (
        <FocusOnMount className="rounded-lg border-2 border-success bg-success-soft p-3 font-semibold text-success">
          {t('saved')}
        </FocusOnMount>
      ) : null}
      {row && payload ? (
        <Card className="space-y-3">
          <p className="text-sm text-muted">
            {t(`method.${row.method}`)} ·{' '}
            {t('updated', { date: format.dateTime(row.createdAt, { dateStyle: 'medium' }) })}
          </p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
            {BODY_DIMS.map((d) => (
              <div key={d} className="contents">
                <dt>{tm(`dims.${d}.label`)}</dt>
                <dd className="text-right font-semibold">
                  {payload.values[d].value} {tm('cm')}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted">{t('privacy')}</p>
        </Card>
      ) : (
        <p>{t('empty')}</p>
      )}
      <Link
        href="/me/measure"
        className={buttonVariants({ variant: row ? 'secondary' : 'primary' })}
      >
        {row ? t('remeasure') : t('measureNow')}
      </Link>
    </div>
  );
}
