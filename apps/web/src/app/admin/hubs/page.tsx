import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { hubsRepo } from '@sukatshare/db';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('adminHubs'))('title') };
}

export default async function AdminHubsPage() {
  await requireRole(['admin'], '/admin/hubs');
  const t = await getTranslations('adminHubs');
  const tk = await getTranslations('catalog.hubKind');
  const hubs = await hubsRepo.listHubs(await getDb());
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="text-muted">{t('intro')}</p>
        </div>
        <Link href="/admin/hubs/new" className={buttonVariants()}>
          {t('new')}
        </Link>
      </div>
      {hubs.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {hubs.map((h) => (
            <li key={h.id}>
              <Card className="relative h-full space-y-1">
                <Link
                  href={`/admin/hubs/${h.id}`}
                  className="text-lg font-bold after:absolute after:inset-0 after:rounded-lg"
                >
                  {h.name}
                </Link>
                <p className="text-muted">
                  {tk(h.kind)} · {h.city}
                </p>
                {h.active ? null : <p className="font-semibold text-warn">{t('inactive')}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
