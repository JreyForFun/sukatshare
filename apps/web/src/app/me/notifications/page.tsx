import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { isNotificationKind, type NotificationKind } from '@sukatshare/shared';
import { notificationsRepo, type Notification } from '@sukatshare/db';
import { markNotificationsReadAction } from '@/app/actions/notifications';
import { FocusOnMount } from '@/components/forms/focus-on-mount';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { firstParam, type SearchParams } from '@/lib/search-params';
import { requireUser } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('notifications'))('title') };
}

type KnownNotification = Notification & { kind: NotificationKind };

const VIEW: Record<
  NotificationKind,
  { message: 'pickup_collected' | 'pickup_reminder' | 'reservation_no_show'; href: string }
> = {
  'pickup.collected': { message: 'pickup_collected', href: '/me/reservations' },
  'pickup.reminder': { message: 'pickup_reminder', href: '/me/reservations' },
  'reservation.no_show': { message: 'reservation_no_show', href: '/me/matches' },
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser('/me/notifications');
  const read = firstParam((await searchParams).read);
  const db = await getDb();
  const [all, unread] = await Promise.all([
    notificationsRepo.listForUser(db, user.id),
    notificationsRepo.unreadCount(db, user.id),
  ]);
  const list = all.filter((n): n is KnownNotification => isNotificationKind(n.kind));
  const t = await getTranslations('notifications');
  const format = await getFormatter();
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {read === 'done' ? (
        <FocusOnMount className="rounded-lg border-2 border-success bg-success-soft p-3 font-semibold text-success">
          {t('markedRead')}
        </FocusOnMount>
      ) : null}
      {read === 'failed' ? (
        <FocusOnMount className="rounded-lg border-2 border-danger bg-danger-soft p-3 font-semibold text-danger">
          {t('markFailed')}
        </FocusOnMount>
      ) : null}
      {unread > 0 ? (
        <form action={markNotificationsReadAction}>
          <Button type="submit" variant="secondary">
            {t('markRead')}
          </Button>
        </form>
      ) : null}
      {list.length === 0 ? <p>{t('empty')}</p> : null}
      <ul className="space-y-3">
        {list.map((n) => (
          <li key={n.id}>
            <Card className="space-y-1">
              <p className="font-semibold">
                {!n.readAt ? (
                  <span className="mr-2 text-sm font-bold text-brand">{t('new')}</span>
                ) : null}
                {t(`kinds.${VIEW[n.kind].message}`)}
              </p>
              <p className="text-sm text-muted">
                <time dateTime={n.createdAt.toISOString()}>
                  {format.dateTime(n.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </p>
              <Link
                href={VIEW[n.kind].href}
                className="inline-flex min-h-touch items-center underline"
              >
                {t('open')}
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
