import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LinkCards } from '@/components/link-cards';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin'))('title') };
}

export default async function AdminPage() {
  await requireRole(['admin'], '/admin');
  const t = await getTranslations('admin');
  const th = await getTranslations('adminHubs');
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="text-muted">{t('intro')}</p>
      </div>
      <LinkCards links={[{ href: '/admin/hubs', title: th('title'), body: th('intro') }]} />
    </div>
  );
}
