import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { StatTiles } from '@/components/impact/stat-tiles';
import { loadPublicImpact } from '@/server/impact';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('impact'))('title') };
}

// Rendered per request (no DB at build time); the data itself is cached for 5 minutes.
export const dynamic = 'force-dynamic';

/** Public headline numbers (no per-person data). */
export default async function ImpactPage() {
  const { summary, demo } = await loadPublicImpact();
  const t = await getTranslations('impact');
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p>{t('publicIntro')}</p>
        {demo ? (
          <p className="inline-block rounded-full border-2 border-warn bg-warn-soft px-3 py-0.5 text-sm font-bold">
            {t('demoData')}
          </p>
        ) : null}
      </div>
      <StatTiles summary={summary} />
      <p className="text-sm text-muted">{t('estimateNote')}</p>
    </div>
  );
}
