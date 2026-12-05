import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LocaleSwitcher } from './locale-switcher';

export async function SiteHeader() {
  const t = await getTranslations('nav');
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2">
        <Link
          href="/"
          className="min-h-touch inline-flex items-center text-xl font-bold text-ink no-underline hover:no-underline"
        >
          Sukat<span className="text-brand">Share</span>
        </Link>
        <nav aria-label={t('label')} className="flex items-center gap-1">
          <Link
            href="/impact"
            className="min-h-touch inline-flex items-center rounded-lg px-3 text-sm font-semibold no-underline hover:bg-surface-muted"
          >
            {t('impact')}
          </Link>
          <LocaleSwitcher />
        </nav>
      </div>
    </header>
  );
}
