import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { CATEGORIES } from '@sukatshare/shared';
import { hubsRepo } from '@sukatshare/db';
import { SelectField } from '@/components/forms/select-field';
import { BarChart } from '@/components/impact/bar-chart';
import { StatTiles } from '@/components/impact/stat-tiles';
import { LinkCards } from '@/components/link-cards';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { firstParam, type SearchParams } from '@/lib/search-params';
import { loadImpact, sinceDaysAgo } from '@/server/impact';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin'))('title') };
}

const PERIODS = ['30', '90', '365', 'all'] as const;
const filterSchema = z.object({
  period: z.enum(PERIODS).catch('all'),
  hub: z.uuid().optional().catch(undefined),
});

export default async function AdminPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole(['admin'], '/admin');
  const sp = await searchParams;
  const f = filterSchema.parse({ period: firstParam(sp.period), hub: firstParam(sp.hub) });
  const since = sinceDaysAgo(f.period === 'all' ? undefined : Number(f.period));
  const [impact, hubs] = await Promise.all([
    loadImpact({ since, hubId: f.hub }),
    hubsRepo.listHubs(await getDb()),
  ]);
  const t = await getTranslations('admin');
  const ti = await getTranslations('impact');
  const th = await getTranslations('adminHubs');
  const tc = await getTranslations('catalog');
  const format = await getFormatter();
  const monthLabel = (m: string) =>
    format.dateTime(new Date(`${m}-01T00:00:00Z`), {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="text-muted">{t('intro')}</p>
      </div>
      <LinkCards
        links={[
          { href: '/admin/hubs', title: th('title'), body: th('intro') },
          { href: '/admin/impact-settings', title: t('settingsTitle'), body: t('settingsBody') },
          { href: '/admin/audit', title: t('auditTitle'), body: t('auditBody') },
        ]}
      />
      <section aria-labelledby="impact-heading" className="space-y-4">
        <h2 id="impact-heading" className="text-xl font-bold">
          {ti('title')}
        </h2>
        {impact.demo ? (
          <p className="inline-block rounded-full border-2 border-warn bg-warn-soft px-3 py-0.5 text-sm font-bold">
            {ti('demoData')}
          </p>
        ) : null}
        <form method="get" aria-label={t('filters')} className="flex flex-wrap items-end gap-3">
          <SelectField
            name="period"
            label={t('period')}
            defaultValue={f.period}
            options={PERIODS.map((p) => ({ value: p, label: t(`periods.${p}`) }))}
          />
          <SelectField
            name="hub"
            label={t('hub')}
            defaultValue={f.hub ?? ''}
            placeholder={t('allHubs')}
            options={hubs.map((h) => ({ value: h.id, label: h.name }))}
          />
          <Button type="submit" variant="secondary">
            {t('apply')}
          </Button>
        </form>
        <StatTiles summary={impact.summary} detailed />
        <p className="text-sm text-muted">{ti('estimateNote')}</p>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <BarChart
              id="chart-monthly"
              title={t('chartMonthly')}
              rows={impact.data.monthly.map((m) => ({
                key: m.month,
                label: monthLabel(m.month),
                value: m.collected,
              }))}
            />
          </Card>
          <Card>
            <BarChart
              id="chart-category"
              title={t('chartCategory')}
              rows={CATEGORIES.filter((c) => impact.data.collectedByCategory[c]).map((c) => ({
                key: c,
                label: tc(`category.${c}`),
                value: impact.data.collectedByCategory[c] ?? 0,
              }))}
            />
          </Card>
          <Card>
            <BarChart
              id="chart-hub"
              title={t('chartHub')}
              rows={impact.data.byHub.map((h) => ({
                key: h.hubId,
                label: h.hubName,
                value: h.collected,
              }))}
            />
          </Card>
          <Card className="space-y-2">
            <h3 className="text-lg font-bold">{t('funnelTitle')}</h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              <dt>{t('reservationsCreated')}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {impact.data.reservationsCreated}
              </dd>
              <dt>{t('reservationsCollected')}</dt>
              <dd className="text-right font-semibold tabular-nums">
                {impact.data.reservationsCollected}
              </dd>
              <dt>{t('feedbackAnswers')}</dt>
              <dd className="text-right font-semibold tabular-nums">{impact.data.feedbackTotal}</dd>
              <dt>{t('feedbackFits')}</dt>
              <dd className="text-right font-semibold tabular-nums">{impact.data.feedbackFits}</dd>
            </dl>
          </Card>
        </div>
      </section>
    </div>
  );
}
