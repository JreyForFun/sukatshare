import { useTranslations } from 'next-intl';

export interface BarRow {
  key: string;
  label: string;
  value: number;
}

/**
 * Single-series horizontal bar chart in plain HTML: label | bar | value. Values are
 * printed at the bar tip (text ink, never the bar colour), bars are <= 24px with a 4px
 * rounded end, and a table view is always available.
 */
export function BarChart({
  id,
  title,
  rows,
  format = (n) => String(n),
}: {
  id: string;
  title: string;
  rows: readonly BarRow[];
  format?: (n: number) => string;
}) {
  const t = useTranslations('impact');
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure aria-labelledby={`${id}-title`} className="space-y-3">
      <figcaption id={`${id}-title`} className="text-lg font-bold">
        {title}
      </figcaption>
      {rows.length === 0 ? (
        <p className="text-muted">{t('noData')}</p>
      ) : (
        <>
          <ul className="space-y-[2px]">
            {rows.map((r) => (
              <li
                key={r.key}
                className="grid grid-cols-[minmax(6rem,10rem)_1fr] items-center gap-3"
              >
                <span className="text-sm break-words">{r.label}</span>
                <span className="flex items-center gap-2" title={`${r.label}: ${format(r.value)}`}>
                  <span
                    aria-hidden="true"
                    className="block h-5 max-h-6 rounded-r bg-chart forced-color-adjust-none forced-colors:bg-[CanvasText]"
                    style={{ width: `${(r.value / max) * 85}%`, minWidth: r.value > 0 ? 2 : 0 }}
                  />
                  <span className="text-sm font-semibold tabular-nums">{format(r.value)}</span>
                </span>
              </li>
            ))}
          </ul>
          <details>
            <summary className="min-h-touch cursor-pointer py-2 text-sm font-semibold underline">
              {t('showTable')}
            </summary>
            <table className="mt-2 w-full text-left text-sm">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-1 pr-4">
                    {t('tableLabel')}
                  </th>
                  <th scope="col" className="py-1 text-right">
                    {t('tableValue')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-b border-line">
                    <th scope="row" className="py-1 pr-4 font-normal">
                      {r.label}
                    </th>
                    <td className="py-1 text-right tabular-nums">{format(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  );
}
