import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { auditRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { firstParam, type SearchParams } from '@/lib/search-params';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('adminAudit'))('title') };
}

const PAGE_SIZE = 50;
const before = z.coerce
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .optional()
  .catch(undefined);

/** Newest first, keyset-paginated. Actor ids are shortened; meta is never shown (may hold ids). */
export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole(['admin'], '/admin/audit');
  const beforeId = before.parse(firstParam((await searchParams).before));
  const rows = await auditRepo.listAudit(await getDb(), { limit: PAGE_SIZE + 1, beforeId });
  const page = rows.slice(0, PAGE_SIZE);
  const hasMore = rows.length > PAGE_SIZE;
  const t = await getTranslations('adminAudit');
  const format = await getFormatter();
  const short = (id: string | null) => (id ? `${id.slice(0, 10)}…` : t('system'));
  return (
    <div className="space-y-6">
      <Link href="/admin" className="inline-flex min-h-touch items-center underline">
        {t('back')}
      </Link>
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {page.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{t('title')}</caption>
            <thead>
              <tr className="border-b-2 border-line-strong">
                <th scope="col" className="py-2 pr-4">
                  {t('when')}
                </th>
                <th scope="col" className="py-2 pr-4">
                  {t('action')}
                </th>
                <th scope="col" className="py-2 pr-4">
                  {t('entity')}
                </th>
                <th scope="col" className="py-2">
                  {t('actor')}
                </th>
              </tr>
            </thead>
            <tbody>
              {page.map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <td className="py-2 pr-4 whitespace-nowrap">
                    <time dateTime={r.at.toISOString()}>
                      {format.dateTime(r.at, { dateStyle: 'medium', timeStyle: 'short' })}
                    </time>
                  </td>
                  <td className="py-2 pr-4 font-mono">{r.action}</td>
                  <td className="py-2 pr-4">{r.entity}</td>
                  <td className="py-2 font-mono">{short(r.actorId)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label={t('pagination')} className="flex flex-wrap gap-4">
        {beforeId ? (
          <Link href="/admin/audit" className="inline-flex min-h-touch items-center underline">
            {t('newest')}
          </Link>
        ) : null}
        {hasMore ? (
          <Link
            href={`/admin/audit?before=${page[page.length - 1]?.id}`}
            className="inline-flex min-h-touch items-center underline"
          >
            {t('older')}
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
