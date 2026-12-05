'use client';

import { useTranslations } from 'next-intl';
import {
  AUDIENCES,
  CATEGORIES,
  CONDITIONS,
  SLEEVES,
  STYLES,
  garmentDimsFor,
  type Category,
} from '@sukatshare/shared';
import { Button } from '@/components/ui/button';

type EditStep = 'category' | 'measure' | 'details' | 'photo';

interface Props {
  data: FormData;
  hubs: readonly { id: string; name: string }[];
  donations: readonly { id: string; label: string }[];
  onEdit: (step: EditStep) => void;
}

const oneOf = <T extends string>(list: readonly T[], v: string): T | undefined =>
  list.find((x) => x === v);

/** Read-only summary of the intake form before saving. */
export function IntakeReview({ data, hubs, donations, onEdit }: Props) {
  const t = useTranslations('intake');
  const tc = useTranslations('catalog');
  const get = (k: string) => {
    const v = data.get(k);
    return typeof v === 'string' ? v.trim() : '';
  };
  const category = oneOf(CATEGORIES, get('category')) ?? ('polo' as Category);
  const sleeve = oneOf(SLEEVES, get('sleeve'));
  const condition = oneOf(CONDITIONS, get('condition'));
  const audience = oneOf(AUDIENCES, get('audience'));
  const style = oneOf(STYLES, get('style'));
  const photo = data.get('photo');
  const notSet = t('notSet');

  const groups: { step: EditStep; rows: [string, string][] }[] = [
    {
      step: 'category',
      rows: [
        [t('hub'), hubs.find((h) => h.id === get('hubId'))?.name ?? notSet],
        [t('category'), tc(`category.${category}`)],
        [t('sleeve'), sleeve ? tc(`sleeve.${sleeve}`) : notSet],
      ],
    },
    {
      step: 'measure',
      rows: garmentDimsFor(category)
        .filter((d) => d !== 'sleeve' || sleeve === 'long')
        .map((d) => [
          tc(`dim.${d}.label`),
          get(`dim_${d}`) ? `${get(`dim_${d}`)} ${tc('cm')}` : notSet,
        ]),
    },
    {
      step: 'details',
      rows: [
        [t('condition'), condition ? tc(`condition.${condition}`) : notSet],
        [t('sizeLabel'), get('sizeLabel') || notSet],
        [t('audience'), audience ? tc(`audience.${audience}`) : notSet],
        [t('style'), style ? tc(`style.${style}`) : notSet],
        [t('schoolName'), get('schoolName') || notSet],
        [t('donation'), donations.find((d) => d.id === get('donationId'))?.label ?? notSet],
        [t('notes'), get('notes') || notSet],
      ],
    },
    {
      step: 'photo',
      rows: [[t('photo'), photo instanceof File && photo.size > 0 ? photo.name : notSet]],
    },
  ];

  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g.step} className="rounded-lg border border-line p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold">{t(`steps.${g.step}`)}</h3>
            <Button type="button" variant="ghost" onClick={() => onEdit(g.step)}>
              {t('edit')}
              <span className="sr-only">: {t(`steps.${g.step}`)}</span>
            </Button>
          </div>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {g.rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
