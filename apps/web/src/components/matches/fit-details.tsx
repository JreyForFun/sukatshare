import { useTranslations } from 'next-intl';
import type { FitResult } from '@sukatshare/fit-engine';

/**
 * Plain-language fit explanation, one line per measured dimension plus tips.
 * `limit` shows only the most important lines (problems first).
 */
export function FitDetails({ result, limit }: { result: FitResult; limit?: number }) {
  const t = useTranslations('fit');
  const dims = [...result.dims].sort(
    (a, b) => Number(a.state === 'fits') - Number(b.state === 'fits') || b.weight - a.weight,
  );
  const lines = [
    ...dims.map((d) => ({ key: d.dim, text: t(`${d.dim}.${d.state}`, { cm: d.delta }) })),
    ...result.tips.map((tip) => ({ key: tip, text: t(`tips.${tip}`) })),
  ].slice(0, limit);
  return (
    <ul className="list-disc space-y-1 pl-5">
      {lines.map((l) => (
        <li key={l.key}>{l.text}</li>
      ))}
    </ul>
  );
}
