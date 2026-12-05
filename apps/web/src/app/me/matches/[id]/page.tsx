import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { scoreItem } from '@sukatshare/fit-engine';
import { MAX_ACTIVE_RESERVATIONS, RESERVATION_HOLD_HOURS } from '@sukatshare/shared';
import { matchingRepo } from '@sukatshare/db';
import { ItemPhoto } from '@/components/hub/item-photo';
import { FitBadge } from '@/components/matches/fit-badge';
import { FitDetails } from '@/components/matches/fit-details';
import { ReserveForm } from '@/components/reservations/reserve-form';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { seekerContext } from '@/server/seeker-fit';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('matches'))('detailTitle') };
}

export default async function MatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await requireRole(['seeker'], `/me/matches/${id}`);
  const [ctx, item] = await Promise.all([
    seekerContext(user.id),
    matchingRepo.getCandidate(await getDb(), id),
  ]);
  const t = await getTranslations('matches');
  const tc = await getTranslations('catalog');
  const ti = await getTranslations('item');
  const back = (
    <Link href="/me/matches" className="inline-flex min-h-touch items-center underline">
      {t('back')}
    </Link>
  );
  if (!item) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {back}
        <h1 className="text-2xl font-bold">{t('goneTitle')}</h1>
        <p className="rounded-lg border-2 border-warn bg-warn-soft p-3 font-semibold">
          {t('gone')}
        </p>
      </div>
    );
  }
  const category = tc(`category.${item.category}`);
  const result = ctx?.fit ? scoreItem(ctx.fit.body, item, ctx.fit.opts) : null;
  const details: [string, string][] = [
    [t('sizeLabel'), item.sizeLabel],
    [t('condition'), tc(`condition.${item.condition}`)],
    [t('audienceLabel'), tc(`audience.${item.audience}`)],
    [t('style'), tc(`style.${item.style}`)],
    ...(item.schoolName ? [[t('school'), item.schoolName] as [string, string]] : []),
  ];
  return (
    <div className="mx-auto max-w-xl space-y-6">
      {back}
      <h1 className="text-2xl font-bold">{ti('title', { category, size: item.sizeLabel })}</h1>
      {item.photoKey ? (
        <ItemPhoto photoKey={item.photoKey} alt={ti('photoAlt', { category })} size={240} />
      ) : null}
      <section aria-labelledby="fit-heading" className="space-y-2">
        <h2 id="fit-heading" className="text-xl font-bold">
          {t('howItFits')}
        </h2>
        {result ? (
          <>
            <FitBadge label={result.label} />
            <FitDetails result={result} />
          </>
        ) : (
          <p>
            <Link href="/me/measure" className="inline-flex min-h-touch items-center underline">
              {t('measureForFit')}
            </Link>
          </p>
        )}
      </section>
      <section aria-labelledby="details-heading" className="space-y-2">
        <h2 id="details-heading" className="text-xl font-bold">
          {t('details')}
        </h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {details.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-semibold">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Card className="space-y-3">
        <h2 className="text-xl font-bold">{t('pickupTitle')}</h2>
        <p>
          <span className="font-semibold">{item.hubName}</span>
          <br />
          {item.hubAddress}, {item.hubCity}
        </p>
        {item.hubHours ? <p>{t('hours', { hours: item.hubHours })}</p> : null}
        <p className="text-sm text-muted">
          {t('holdInfo', { hours: RESERVATION_HOLD_HOURS, max: MAX_ACTIVE_RESERVATIONS })}
        </p>
        <ReserveForm itemId={item.id} />
      </Card>
    </div>
  );
}
