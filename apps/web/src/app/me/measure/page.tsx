import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MeasureWizard } from '@/components/measure/measure-wizard';
import { fakeDetectorAllowed } from '@/server/fake-detector-flag';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('measure'))('title') };
}

export default async function MeasurePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(['seeker'], '/me/measure');
  const t = await getTranslations('measure');
  const useFake = fakeDetectorAllowed((await searchParams).detector);
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <MeasureWizard useFakeDetector={useFake} />
    </div>
  );
}
