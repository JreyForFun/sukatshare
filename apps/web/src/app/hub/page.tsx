import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LinkCards } from '@/components/link-cards';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hub'))('title') };
}

export default async function HubPage() {
  const user = await requireRole(['hub_staff', 'admin'], '/hub');
  const scope = await hubScopeFor(user);
  const t = await getTranslations('hub');
  const th = await getTranslations('hubHome');
  const ti = await getTranslations('hubInventory');
  const td = await getTranslations('hubDonations');
  const tp = await getTranslations('pickup');
  const noHub = scope !== 'all' && scope.hubIds.length === 0;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {noHub ? (
        <p className="rounded-lg border-2 border-warn bg-warn-soft p-3 font-semibold">
          {th('noHub')}
        </p>
      ) : (
        <LinkCards
          links={[
            { href: '/hub/pickup', title: tp('title'), body: th('pickupBody') },
            { href: '/hub/intake', title: ti('intake'), body: th('intakeBody') },
            { href: '/hub/inventory', title: ti('title'), body: th('inventoryBody') },
            { href: '/hub/donations', title: td('title'), body: th('donationsBody') },
          ]}
        />
      )}
    </div>
  );
}
