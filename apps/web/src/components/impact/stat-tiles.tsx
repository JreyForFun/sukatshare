import { useFormatter, useTranslations } from 'next-intl';
import type { ImpactSummary } from '@sukatshare/shared';
import { Card } from '@/components/ui/card';

/** Headline numbers. Estimates are labelled as such right under the number. */
export function StatTiles({ summary, detailed }: { summary: ImpactSummary; detailed?: boolean }) {
  const t = useTranslations('impact');
  const format = useFormatter();
  const pct = (r: number | null) =>
    r === null ? t('notYet') : format.number(r, { style: 'percent', maximumFractionDigits: 0 });
  const tiles = [
    { key: 'items', label: t('itemsReused'), value: format.number(summary.itemsReused) },
    {
      key: 'kg',
      label: t('kgDiverted'),
      value: `${format.number(summary.kgDiverted, { maximumFractionDigits: 1 })} kg`,
      note: t('estimate'),
    },
    {
      key: 'php',
      label: t('phpSaved'),
      value: format.number(summary.phpSaved, {
        style: 'currency',
        currency: 'PHP',
        maximumFractionDigits: 0,
      }),
      note: t('estimate'),
    },
    { key: 'fit', label: t('fitSuccess'), value: pct(summary.fitSuccessRate) },
    ...(detailed
      ? [{ key: 'conv', label: t('conversion'), value: pct(summary.conversionRate) }]
      : []),
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tiles.map((tile) => (
        <Card key={tile.key} className="space-y-1 p-4 sm:p-4">
          <dt className="text-sm font-semibold text-muted">{tile.label}</dt>
          <dd className="text-2xl font-bold tabular-nums">{tile.value}</dd>
          {tile.note ? <dd className="text-xs text-muted">{tile.note}</dd> : null}
        </Card>
      ))}
    </dl>
  );
}
