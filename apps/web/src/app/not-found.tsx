import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export default async function NotFound() {
  const t = await getTranslations('errors');
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('notFoundTitle')}</h1>
      <p className="text-muted">{t('notFoundBody')}</p>
      <Link href="/" className="inline-flex min-h-touch items-center underline">
        {t('backHome')}
      </Link>
    </div>
  );
}
