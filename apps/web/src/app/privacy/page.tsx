import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { DeleteAccountForm } from '@/components/privacy/delete-account-form';
import { requireUser } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('privacy'))('title') };
}

export default async function PrivacyPage() {
  const user = await requireUser('/privacy');
  const t = await getTranslations('privacy');
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <Card className="space-y-2">
        <h2 className="text-xl font-bold">{t('promiseTitle')}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t('promisePhotos')}</li>
          <li>{t('promiseEncrypted')}</li>
          <li>{t('promiseStaff')}</li>
        </ul>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-xl font-bold">{t('exportTitle')}</h2>
        <p>{t('exportBody')}</p>
        {/* A plain link: the route returns a JSON attachment. */}
        <a
          href="/api/me/export"
          download
          className="inline-flex min-h-touch items-center rounded-lg border-2 border-brand px-4 font-semibold no-underline"
        >
          {t('exportSubmit')}
        </a>
      </Card>
      <Card className="space-y-3 border-danger">
        <h2 className="text-xl font-bold text-danger">{t('deleteTitle')}</h2>
        <p>{t('deleteBody')}</p>
        <DeleteAccountForm email={user.email} />
      </Card>
    </div>
  );
}
