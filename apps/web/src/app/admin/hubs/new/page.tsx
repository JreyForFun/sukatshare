import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { createHubAction } from '@/app/actions/admin';
import { HubForm } from '@/components/admin/hub-form';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('adminHubs'))('new') };
}

export default async function NewHubPage() {
  await requireRole(['admin'], '/admin/hubs/new');
  const t = await getTranslations('adminHubs');
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/admin/hubs" className="inline-flex min-h-touch items-center gap-1">
        <span aria-hidden="true">←</span> {t('back')}
      </Link>
      <h1 className="text-2xl font-bold">{t('new')}</h1>
      <HubForm action={createHubAction} />
    </div>
  );
}
