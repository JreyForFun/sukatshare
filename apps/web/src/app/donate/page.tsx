import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { donationsRepo, hubsRepo } from '@sukatshare/db';
import { cancelPledgeAction } from '@/app/actions/donations';
import { PledgeForm } from '@/components/donor/pledge-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('donate'))('title') };
}

export default async function DonatePage() {
  const user = await requireRole(['donor', 'admin'], '/donate');
  const db = await getDb();
  const [hubs, mine] = await Promise.all([
    hubsRepo.listHubs(db, { activeOnly: true }),
    donationsRepo.listForDonor(db, user.id),
  ]);
  const t = await getTranslations('donate');
  const tc = await getTranslations('catalog');
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="text-muted">{t('intro')}</p>
      </div>
      {hubs.length === 0 ? (
        <p>{t('noHubs')}</p>
      ) : (
        <PledgeForm hubs={hubs.map((h) => ({ id: h.id, label: `${h.name} (${h.city})` }))} />
      )}
      <section aria-labelledby="my-pledges" className="space-y-3">
        <h2 id="my-pledges" className="text-xl font-bold">
          {t('mineTitle')}
        </h2>
        {mine.length === 0 ? (
          <p>{t('mineEmpty')}</p>
        ) : (
          <ul className="space-y-3">
            {mine.map((d) => (
              <li key={d.id}>
                <Card className="space-y-2 p-3 sm:p-4">
                  <p className="font-bold">{d.hubName}</p>
                  <p className="break-words">{d.description}</p>
                  <p className="text-sm text-muted">
                    {t('items', { count: d.estItems })} · {tc(`donationStatus.${d.status}`)} ·{' '}
                    {format.dateTime(d.createdAt, { dateStyle: 'medium' })}
                  </p>
                  {d.status === 'pledged' ? (
                    <form action={cancelPledgeAction.bind(null, d.id)}>
                      <Button type="submit" variant="ghost">
                        {t('cancel')}
                      </Button>
                    </form>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
