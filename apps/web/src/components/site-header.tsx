import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { notificationsRepo } from '@sukatshare/db';
import { signOutAction } from '@/app/actions/auth';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { getSession } from '@/server/session';
import { LocaleSwitcher } from './locale-switcher';

const navLink =
  'min-h-touch min-w-touch inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md px-2 text-sm font-bold no-underline hover:bg-surface-muted';

async function unreadFor(userId: string): Promise<number> {
  try {
    return await notificationsRepo.unreadCount(await getDb(), userId);
  } catch (err) {
    logger.warn({ err }, 'unread count failed');
    return 0;
  }
}

export async function SiteHeader() {
  const t = await getTranslations('nav');
  const user = await getSession();
  const unread = user ? await unreadFor(user.id) : 0;
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link
          href="/"
          className="min-h-touch inline-flex items-center font-display text-2xl font-semibold tracking-tight text-ink no-underline hover:no-underline"
        >
          Sukat
          <span className="underline decoration-tape decoration-4 underline-offset-4">Share</span>
        </Link>
        <nav aria-label={t('label')} className="-mx-2 flex flex-wrap items-center sm:mx-0 sm:gap-1">
          <Link href="/impact" className={navLink}>
            {t('impact')}
          </Link>
          {user ? (
            <>
              <Link
                href="/me/notifications"
                className={navLink}
                aria-label={
                  unread ? t('notificationsUnread', { count: unread }) : t('notifications')
                }
              >
                {t('notifications')}
                {unread ? (
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-flex min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white"
                  >
                    {unread > 99 ? '99+' : unread}
                  </span>
                ) : null}
              </Link>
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
