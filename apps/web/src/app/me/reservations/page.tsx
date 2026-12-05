import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { reservationsRepo, type SeekerReservation } from '@sukatshare/db';
import { cancelReservationAction } from '@/app/actions/reservations';
import { Announcer } from '@/components/forms/announcer';
import { ConfirmAction } from '@/components/forms/confirm-action';
import { FocusOnMount } from '@/components/forms/focus-on-mount';
import { ItemPhoto } from '@/components/hub/item-photo';
import { FeedbackForm } from '@/components/reservations/feedback-form';
import { PickupCode } from '@/components/reservations/pickup-code';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { firstParam, type SearchParams } from '@/lib/search-params';
import { pickupCodeFor } from '@/server/pickup-code';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('reservations'))('title') };
}

/** Derives the pickup code; a missing/invalid secret shows a message instead of crashing. */
function safeCode(reservationId: string): string | null {
  try {
    return pickupCodeFor(reservationId);
  } catch (err) {
    logger.error({ err }, 'pickup code unavailable');
    return null;
  }
}

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireRole(['seeker'], '/me/reservations');
  const list = await reservationsRepo.listForSeeker(await getDb(), user.id);
  const reservedId = firstParam((await searchParams).reserved);
  const t = await getTranslations('reservations');
  const tc = await getTranslations('catalog');
  const ti = await getTranslations('item');
  const format = await getFormatter();
  const active = list.filter((r) => r.status === 'active');
  const past = list.filter((r) => r.status !== 'active');
  const title = (r: SeekerReservation) =>
    ti('title', { category: tc(`category.${r.category}`), size: r.sizeLabel });
  const when = (d: Date) => format.dateTime(d, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 id="reservations-heading" tabIndex={-1} className="text-2xl font-bold">
        {t('title')}
      </h1>
      {reservedId && active.some((r) => r.id === reservedId) ? (
        <FocusOnMount className="rounded-lg border-2 border-success bg-success-soft p-3 font-semibold text-success">
          {t('reserved')}
        </FocusOnMount>
      ) : null}
      <Announcer>
        {list.length === 0 ? (
          <div className="space-y-3">
            <p>{t('empty')}</p>
            <Link href="/me/matches" className={buttonVariants()}>
              {t('findMatches')}
            </Link>
          </div>
        ) : null}
        {active.length ? (
          <section aria-labelledby="active-heading" className="space-y-3">
            <h2 id="active-heading" className="text-xl font-bold">
              {t('active')}
            </h2>
            <ul className="space-y-4">
              {active.map((r) => {
                const code = safeCode(r.id);
                return (
                  <li key={r.id}>
                    <Card className="space-y-4">
                      <div className="flex gap-4">
                        {r.photoKey ? <ItemPhoto photoKey={r.photoKey} alt="" size={80} /> : null}
                        <div className="space-y-1">
                          <h3 className="text-lg font-bold">{title(r)}</h3>
                          <p className="font-semibold">{t('until', { date: when(r.expiresAt) })}</p>
                        </div>
                      </div>
                      {code ? (
                        <PickupCode code={code} />
                      ) : (
                        <p className="rounded-lg border-2 border-warn bg-warn-soft p-3 font-semibold">
                          {t('codeUnavailable')}
                        </p>
                      )}
                      <p>
                        <span className="font-semibold">{r.hubName}</span>
                        <br />
                        {r.hubAddress}, {r.hubCity}
                        {r.hubHours ? (
                          <>
                            <br />
                            {t('hours', { hours: r.hubHours })}
                          </>
                        ) : null}
                      </p>
                      <ConfirmAction
                        action={cancelReservationAction}
                        reservationId={r.id}
                        itemLabel={title(r)}
                        summary={t('cancel')}
                        hint={t('cancelHint')}
                        confirm={t('cancelConfirm')}
                        pendingLabel={t('cancelling')}
                        focusId="reservations-heading"
                      />
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {past.length ? (
          <section aria-labelledby="past-heading" className="space-y-3">
            <h2 id="past-heading" className="text-xl font-bold">
              {t('past')}
            </h2>
            <ul className="space-y-4">
              {past.map((r) => (
                <li key={r.id}>
                  <Card className="space-y-3">
                    <h3 id={`r-${r.id}`} tabIndex={-1} className="text-lg font-bold">
                      {title(r)}
                    </h3>
                    <p className="text-sm text-muted">
                      {t(`status.${r.status}`)} · {r.hubName}
                    </p>
                    {r.status === 'collected' && !r.feedback ? (
                      <FeedbackForm reservationId={r.id} focusId={`r-${r.id}`} />
                    ) : null}
                    {r.feedback ? (
                      <p>{t('feedbackGiven', { result: t(`feedback.${r.feedback}`) })}</p>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </Announcer>
    </div>
  );
}
