import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hub'))('title') };
}

export default async function HubPage() {
  await requireRole(['hub_staff', 'admin'], '/hub');
  const t = await getTranslations('hub');
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <p className="text-muted">{t('intro')}</p>
    </div>
  );
}
