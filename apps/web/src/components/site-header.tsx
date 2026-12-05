import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { signOutAction } from '@/app/actions/auth';
import { getSession } from '@/server/session';
import { LocaleSwitcher } from './locale-switcher';

const navLink =
  'min-h-touch inline-flex items-center rounded-lg px-3 text-sm font-semibold no-underline hover:bg-surface-muted';

export async function SiteHeader() {
  const t = await getTranslations('nav');
  const user = await getSession();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link
          href="/"
          className="min-h-touch inline-flex items-center text-xl font-bold text-ink no-underline hover:no-underline"
        >
          Sukat<span className="text-brand">Share</span>
        </Link>
        <nav aria-label={t('label')} className="flex flex-wrap items-center gap-1">
          <Link href="/impact" className={navLink}>
            {t('impact')}
          </Link>
          {user ? (
            <>
              <Link href="/me" className={navLink}>
                {t('account')}
              </Link>
              <form action={signOutAction}>
                <button type="submit" className={navLink}>
                  {t('signOut')}
                </button>
              </form>
            </>
          ) : (
            <Link href="/sign-in" className={navLink}>
              {t('signIn')}
            </Link>
          )}
          <LocaleSwitcher />
        </nav>
      </div>
    </header>
  );
}
