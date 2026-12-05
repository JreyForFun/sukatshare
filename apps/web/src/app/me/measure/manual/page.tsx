import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ManualMeasureForm } from '@/components/measure/manual-measure-form';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('measure'))('manualTitle') };
}

export default async function ManualMeasurePage() {
  await requireRole(['seeker'], '/me/measure/manual');
  const t = await getTranslations('measure');
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('manualTitle')}</h1>
        <p className="text-muted">{t('manualIntro')}</p>
      </div>
      <ManualMeasureForm />
    </div>
  );
}
