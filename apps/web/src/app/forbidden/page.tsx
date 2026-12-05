import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('errors'))('forbiddenTitle') };
}

export default async function ForbiddenPage() {
  const t = await getTranslations('errors');
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('forbiddenTitle')}</h1>
      <p className="text-muted">{t('forbiddenBody')}</p>
      <Link href="/me" className="inline-flex min-h-touch items-center underline">
        {t('backAccount')}
      </Link>
    </div>
  );
}
