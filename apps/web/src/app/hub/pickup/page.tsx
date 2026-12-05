import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { reservationsRepo } from '@sukatshare/db';
import { noShowAction } from '@/app/actions/pickup';
import { Announcer } from '@/components/forms/announcer';
import { ConfirmAction } from '@/components/forms/confirm-action';
import { PickupPanel } from '@/components/hub/pickup-panel';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { hubScopeFor } from '@/server/scope';
import { maskName } from '@/lib/mask-name';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('pickup'))('title') };
}

export default async function PickupPage() {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/pickup');
  const scope = await hubScopeFor(user);
  const waiting = await reservationsRepo.listForHub(await getDb(), scope);
  const t = await getTranslations('pickup');
  const tc = await getTranslations('catalog');
  const ti = await getTranslations('item');
  const format = await getFormatter();
  const now = new Date();
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p>{t('intro')}</p>
      </div>
      <PickupPanel />
      <section aria-labelledby="waiting-heading" className="space-y-3">
        <h2 id="waiting-heading" tabIndex={-1} className="text-xl font-bold">
          {t('waiting')}
        </h2>
        <Announcer>
          {waiting.length === 0 ? <p>{t('waitingEmpty')}</p> : null}
          <ul className="space-y-3">
            {waiting.map((r) => {
              const overdue = r.expiresAt <= now;
              const title = ti('title', {
                category: tc(`category.${r.category}`),
                size: r.sizeLabel,
              });
              return (
                <li key={r.id}>
                  <Card className="space-y-2">
                    <h3 className="font-bold">{title}</h3>
                    <p>{t('forSeeker', { name: maskName(r.seekerName) ?? t('unknownSeeker') })}</p>
                    <p className="text-sm text-muted">
                      {r.hubName} ·{' '}
                      {overdue
                        ? t('overdue')
                        : t('until', {
                            date: format.dateTime(r.expiresAt, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            }),
                          })}
                    </p>
                    {overdue ? (
                      <ConfirmAction
                        action={noShowAction}
                        reservationId={r.id}
                        itemLabel={title}
                        summary={t('noShow')}
                        hint={t('noShowHint')}
                        confirm={t('noShowConfirm')}
                        pendingLabel={t('handingOver')}
                        focusId="waiting-heading"
                      />
                    ) : null}
                  </Card>
                </li>
              );
            })}
          </ul>
        </Announcer>
      </section>
    </div>
  );
}
