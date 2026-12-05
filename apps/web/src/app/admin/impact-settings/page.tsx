import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { impactRepo } from '@sukatshare/db';
import { ImpactSettingsForm } from '@/components/admin/impact-settings-form';
import { getDb } from '@/lib/db';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('adminImpact'))('title') };
}

export default async function ImpactSettingsPage() {
  await requireRole(['admin'], '/admin/impact-settings');
  const settings = await impactRepo.getSettings(await getDb());
  const t = await getTranslations('adminImpact');
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/admin" className="inline-flex min-h-touch items-center underline">
        {t('back')}
      </Link>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p>{t('intro')}</p>
      </div>
      <ImpactSettingsForm settings={settings} />
    </div>
  );
}
