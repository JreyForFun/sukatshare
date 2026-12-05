import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { CATEGORIES, ITEM_STATUSES } from '@sukatshare/shared';
import { hubsRepo, itemsRepo } from '@sukatshare/db';
import { ItemPhoto } from '@/components/hub/item-photo';
import { SelectField } from '@/components/forms/select-field';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hubInventory'))('title') };
}

const filterSchema = z.object({
  status: z.enum(ITEM_STATUSES).optional().catch(undefined),
  category: z.enum(CATEGORIES).optional().catch(undefined),
  hub: z.uuid().optional().catch(undefined),
});

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/inventory');
  const raw = await searchParams;
  const f = filterSchema.parse({
    status: typeof raw.status === 'string' && raw.status ? raw.status : undefined,
    category: typeof raw.category === 'string' && raw.category ? raw.category : undefined,
    hub: typeof raw.hub === 'string' && raw.hub ? raw.hub : undefined,
  });
  const db = await getDb();
  const scope = await hubScopeFor(user);
  const hubs = (await hubsRepo.listHubs(db)).filter(
    (h) => scope === 'all' || scope.hubIds.includes(h.id),
  );
  const items = await itemsRepo.listItems(db, scope, {
    ...(f.status ? { status: [f.status] } : {}),
    ...(f.category ? { categories: [f.category] } : {}),
    ...(f.hub ? { hubId: f.hub } : {}),
    limit: 200,
  });
  const hubName = new Map(hubs.map((h) => [h.id, h.name]));
  const t = await getTranslations('hubInventory');
  const tc = await getTranslations('catalog');
  const ti = await getTranslations('item');
  const format = await getFormatter();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Link href="/hub/intake" className={buttonVariants()}>
          {t('intake')}
        </Link>
      </div>
      <form
        method="get"
        aria-label={t('filters')}
        className="grid gap-4 sm:grid-cols-4 sm:items-end"
      >
        <SelectField
          name="status"
          label={t('status')}
          defaultValue={f.status ?? ''}
          placeholder={t('all')}
          options={ITEM_STATUSES.map((s) => ({ value: s, label: tc(`itemStatus.${s}`) }))}
        />
        <SelectField
          name="category"
          label={t('category')}
          defaultValue={f.category ?? ''}
          placeholder={t('all')}
          options={CATEGORIES.map((c) => ({ value: c, label: tc(`category.${c}`) }))}
        />
        {hubs.length > 1 ? (
          <SelectField
            name="hub"
            label={t('hub')}
            defaultValue={f.hub ?? ''}
            placeholder={t('all')}
            options={hubs.map((h) => ({ value: h.id, label: h.name }))}
          />
        ) : null}
        <Button type="submit" variant="secondary">
          {t('apply')}
        </Button>
      </form>
      <p role="status" className="text-muted">
        {t('count', { count: items.length })}
      </p>
      {items.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((i) => (
            <li key={i.id}>
              <Card className="flex gap-3 p-3 sm:p-3">
                {i.photoKey ? (
                  <ItemPhoto
                    photoKey={i.photoKey}
                    alt={ti('photoAlt', { category: tc(`category.${i.category}`) })}
                    size={72}
                  />
                ) : (
                  <span className="flex size-[72px] shrink-0 items-center justify-center rounded-lg bg-surface-muted text-center text-xs text-muted">
                    {t('noPhoto')}
                  </span>
                )}
                <div className="min-w-0 space-y-0.5">
                  <Link
                    href={`/hub/items/${i.id}`}
                    className="flex min-h-touch items-center font-bold"
                  >
                    {ti('title', { category: tc(`category.${i.category}`), size: i.sizeLabel })}
                  </Link>
                  <p className="text-sm">
                    {tc(`itemStatus.${i.status}`)} · {tc(`condition.${i.condition}`)}
                  </p>
                  <p className="text-sm text-muted">
                    {hubName.get(i.hubId)} ·{' '}
                    {t('intakeAt', { date: format.dateTime(i.intakeAt, { dateStyle: 'medium' }) })}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
