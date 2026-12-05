import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { rankItems } from '@sukatshare/fit-engine';
import { AUDIENCES, CATEGORIES, type Category } from '@sukatshare/shared';
import { hubsRepo, matchingRepo } from '@sukatshare/db';
import { SelectField } from '@/components/forms/select-field';
import { ItemPhoto } from '@/components/hub/item-photo';
import { FitBadge } from '@/components/matches/fit-badge';
import { FitDetails } from '@/components/matches/fit-details';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { firstParam, type SearchParams } from '@/lib/search-params';
import { cn } from '@/lib/utils';
import { AUDIENCE_FOR_PURPOSE, seekerContext } from '@/server/seeker-fit';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('matches'))('title') };
}

const filterSchema = z.object({
  category: z.enum(CATEGORIES).optional().catch(undefined),
  audience: z
    .enum([...AUDIENCES, 'all'])
    .optional()
    .catch(undefined),
  hub: z.uuid().optional().catch(undefined),
});
type Filter = z.infer<typeof filterSchema>;

function hrefFor(f: Filter, category?: Category): string {
  const q = new URLSearchParams();
  if (category) q.set('category', category);
  if (f.audience) q.set('audience', f.audience);
  if (f.hub) q.set('hub', f.hub);
  const s = q.toString();
  return s ? `/me/matches?${s}` : '/me/matches';
}

export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireRole(['seeker'], '/me/matches');
  const ctx = await seekerContext(user.id);
  if (!ctx) redirect('/onboarding');
  const sp = await searchParams;
  const f = filterSchema.parse({
    category: firstParam(sp.category),
    audience: firstParam(sp.audience),
    hub: firstParam(sp.hub),
  });
  const audience = f.audience ?? AUDIENCE_FOR_PURPOSE[ctx.purpose];
  const t = await getTranslations('matches');
  const tc = await getTranslations('catalog');
  const ti = await getTranslations('item');

  if (!ctx.fit) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <Card className="space-y-3">
          <h2 className="text-xl font-bold">{t('measureFirstTitle')}</h2>
          <p>{t('measureFirstBody')}</p>
          <Link href="/me/measure" className={buttonVariants()}>
            {t('measureNow')}
          </Link>
          <p>
            <Link
              href="/me/measure/manual"
              className="inline-flex min-h-touch items-center underline"
            >
              {t('manual')}
            </Link>
          </p>
        </Card>
      </div>
    );
  }

  const db = await getDb();
  const [candidates, hubs] = await Promise.all([
    matchingRepo.listCandidates(db, {
      audiences: audience === 'all' ? undefined : [audience],
      hubId: f.hub,
    }),
    hubsRepo.listHubs(db, { activeOnly: true }),
  ]);
  const ranked = rankItems(ctx.fit.body, candidates, ctx.fit.opts);
  const counts = new Map<Category, number>();
  for (const r of ranked) counts.set(r.item.category, (counts.get(r.item.category) ?? 0) + 1);
  const shown = f.category ? ranked.filter((r) => r.item.category === f.category) : ranked;
  const tabs: readonly (Category | undefined)[] = [
    undefined,
    ...CATEGORIES.filter((c) => counts.has(c) || c === f.category),
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p>{t('intro')}</p>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-3">
        {f.category ? <input type="hidden" name="category" value={f.category} /> : null}
        <SelectField
          name="audience"
          label={t('audience')}
          defaultValue={audience}
          options={[
            { value: 'all', label: t('allAudiences') },
            ...AUDIENCES.map((a) => ({ value: a, label: tc(`audience.${a}`) })),
          ]}
        />
        <SelectField
          name="hub"
          label={t('hub')}
          defaultValue={f.hub ?? ''}
          placeholder={t('allHubs')}
          options={hubs.map((h) => ({ value: h.id, label: `${h.name} (${h.city})` }))}
        />
        <Button type="submit" variant="secondary">
          {t('apply')}
        </Button>
      </form>
      <nav aria-label={t('categories')}>
        <ul className="flex flex-wrap gap-2">
          {tabs.map((c) => {
            const current = c === f.category;
            const count = c ? (counts.get(c) ?? 0) : ranked.length;
            return (
              <li key={c ?? 'all'}>
                <Link
                  href={hrefFor(f, c)}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-touch items-center rounded-full border-2 px-4 font-semibold',
                    current ? 'border-brand bg-brand text-on-brand' : 'border-line-strong',
                  )}
                >
                  {c ? tc(`category.${c}`) : t('allCategories')}{' '}
                  <span aria-hidden="true">({count})</span>
                  <span className="sr-only">, {t('count', { count })}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <p role="status" aria-atomic="true" className="font-semibold">
        {t('count', { count: shown.length })}
      </p>
      {shown.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map(({ item, result }) => {
            const title = ti('title', {
              category: tc(`category.${item.category}`),
              size: item.sizeLabel,
            });
            return (
              <li key={item.id}>
                <Card className="relative flex h-full gap-4">
                  {item.photoKey ? <ItemPhoto photoKey={item.photoKey} alt="" size={96} /> : null}
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="text-lg font-bold">
                      <Link
                        href={`/me/matches/${item.id}`}
                        className="underline after:absolute after:inset-0 after:rounded-lg"
                      >
                        {title}
                      </Link>
                    </h2>
                    <div>
                      <FitBadge label={result.label} />
                    </div>
                    <FitDetails result={result} limit={2} />
                    <p className="text-sm text-muted">
                      {item.hubName}, {item.hubCity}
                    </p>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{t('none')}</p>
      )}
    </div>
  );
}
