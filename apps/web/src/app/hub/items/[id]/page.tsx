import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { garmentDimsFor } from '@sukatshare/shared';
import { hubsRepo, itemsRepo } from '@sukatshare/db';
import { updateItemAction, withdrawItemAction } from '@/app/actions/inventory';
import { ItemEditForm } from '@/components/hub/item-edit-form';
import { ItemPhoto } from '@/components/hub/item-photo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('item'))('editTitle') };
}

export default async function ItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const user = await requireRole(['hub_staff', 'admin'], `/hub/items/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await getDb();
  const item = await itemsRepo.getItemInScope(db, id, await hubScopeFor(user));
  if (!item) notFound();
  const hub = await hubsRepo.getHub(db, item.hubId);
  const created = (await searchParams).created === '1';
  const editable = (itemsRepo.EDITABLE_STATUSES as readonly string[]).includes(item.status);
  const t = await getTranslations('item');
  const tc = await getTranslations('catalog');
  const dims = item.measurements as Readonly<Record<string, number | undefined>>;
  const initial: Record<string, string> = {
    sleeve: item.sleeve,
    condition: item.condition,
    sizeLabel: item.sizeLabel,
    audience: item.audience,
    style: item.style,
    schoolName: item.schoolName ?? '',
    notes: item.notes ?? '',
    ...Object.fromEntries(
      garmentDimsFor(item.category).map((d) => [`dim_${d}`, dims[d]?.toString() ?? '']),
    ),
  };
  const title = t('title', { category: tc(`category.${item.category}`), size: item.sizeLabel });

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/hub/inventory" className="inline-flex min-h-touch items-center gap-1">
        <span aria-hidden="true">←</span> {t('back')}
      </Link>
      {created ? (
        <p
          role="status"
          className="rounded-lg border-2 border-success bg-success-soft p-3 font-semibold text-success"
        >
          {t('created')}
        </p>
      ) : null}
      <h1 className="text-2xl font-bold">{title}</h1>
      <Card className="flex flex-wrap gap-4">
        {item.photoKey ? (
          <ItemPhoto
            photoKey={item.photoKey}
            alt={t('photoAlt', { category: tc(`category.${item.category}`) })}
            size={160}
          />
        ) : null}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted">{t('status')}</dt>
          <dd className="font-semibold">{tc(`itemStatus.${item.status}`)}</dd>
          <dt className="text-muted">{t('hub')}</dt>
          <dd className="font-semibold">{hub?.name}</dd>
          {garmentDimsFor(item.category)
            .filter((d) => dims[d] !== undefined)
            .map((d) => (
              <div key={d} className="contents">
                <dt className="text-muted">{tc(`dim.${d}.label`)}</dt>
                <dd className="font-semibold">
                  {dims[d]} {tc('cm')}
                </dd>
              </div>
            ))}
        </dl>
      </Card>
      {item.status === 'available' ? (
        <details className="rounded-lg border border-line p-3">
          <summary className="min-h-touch cursor-pointer content-center font-semibold">
            {t('withdraw')}
          </summary>
          <form action={withdrawItemAction.bind(null, item.id)} className="mt-2 space-y-2">
            <p className="text-sm text-muted">{t('withdrawHint')}</p>
            <Button type="submit" variant="danger">
              {t('withdrawConfirm')}
            </Button>
          </form>
        </details>
      ) : null}
      {editable ? (
        <section aria-labelledby="item-edit" className="space-y-4">
          <h2 id="item-edit" className="text-xl font-bold">
            {t('editTitle')}
          </h2>
          <ItemEditForm
            action={updateItemAction.bind(null, item.id)}
            category={item.category}
            initial={initial}
          />
        </section>
      ) : (
        <p className="text-muted">{t('notEditable')}</p>
      )}
    </div>
  );
}
