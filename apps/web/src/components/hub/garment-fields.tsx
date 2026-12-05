'use client';

import { useTranslations } from 'next-intl';
import { garmentDimsFor, type Category, type Sleeve } from '@sukatshare/shared';
import { Field } from '@/components/forms/field';
import { GarmentDiagram } from './garment-diagram';

interface GarmentFieldsProps {
  category: Category;
  sleeve: Sleeve;
  value: (name: string) => string;
  error: (name: string) => string | undefined;
}

/** One numeric cm input per dimension of the category, each with its diagram and how-to. */
export function GarmentFields({ category, sleeve, value, error }: GarmentFieldsProps) {
  const t = useTranslations('catalog');
  const ti = useTranslations('intake');
  const dims = garmentDimsFor(category).filter((d) => d !== 'sleeve' || sleeve === 'long');
  return (
    <ul className="space-y-4">
      {dims.map((d) => (
        <li key={`${category}-${d}`} className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <GarmentDiagram
            category={category}
            dim={d}
            label={ti('diagramLabel', { dim: t(`dim.${d}.label`) })}
          />
          <div className="flex-1">
            <Field
              name={`dim_${d}`}
              label={`${t(`dim.${d}.label`)} (${t('cm')})`}
              hint={t(`dim.${d}.how`)}
              type="number"
              inputMode="decimal"
              step="any"
              min="1"
              max="120"
              defaultValue={value(`dim_${d}`)}
              error={error(`dim_${d}`)}
              required
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
