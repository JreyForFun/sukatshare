import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { donationsRepo } from '@sukatshare/db';
import { markDonationReceivedAction } from '@/app/actions/donations';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hubDonations'))('title') };
}

export default async function HubDonationsPage() {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/donations');
  const donations = await donationsRepo.listInScope(await getDb(), await hubScopeFor(user));
  const t = await getTranslations('hubDonations');
  const tc = await getTranslations('catalog');
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {donations.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ul className="space-y-3">
          {donations.map((d) => (
            <li key={d.id}>
              <Card className="space-y-2 p-3 sm:p-4">
                <p className="font-bold">{d.hubName}</p>
                <p className="break-words">{d.description}</p>
                <p className="text-sm text-muted">
                  {t('items', { count: d.estItems })} · {tc(`donationStatus.${d.status}`)} ·{' '}
                  {format.dateTime(d.createdAt, { dateStyle: 'medium' })}
                </p>
                {d.status === 'pledged' ? (
                  <form action={markDonationReceivedAction.bind(null, d.id)}>
                    <Button type="submit" variant="secondary">
                      {t('markReceived')}
                    </Button>
                  </form>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
