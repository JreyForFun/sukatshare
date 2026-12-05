import { useTranslations } from 'next-intl';
import type { FitLabel } from '@sukatshare/fit-engine';
import { cn } from '@/lib/utils';

const STYLE: Record<FitLabel, string> = {
  great: 'border-success bg-success-soft text-success',
  good: 'border-brand bg-brand-soft text-ink',
  might: 'border-warn bg-warn-soft text-ink',
  hidden: 'border-line-strong bg-surface-muted text-ink',
};

/** Fit label as text (never colour alone). */
export function FitBadge({ label }: { label: FitLabel }) {
  const t = useTranslations('fit.labels');
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border-2 px-3 py-0.5 text-sm font-bold',
        STYLE[label],
      )}
    >
      {t(label)}
    </span>
  );
}
