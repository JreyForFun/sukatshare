'use client';

import { useTranslations } from 'next-intl';
import { BODY_DIMS, BODY_RANGES, type BodyDim } from '@sukatshare/shared';
import { Field } from '@/components/forms/field';
import { BodyDiagram } from './body-diagram';

export type DimValues = Readonly<Record<BodyDim, string>>;

/** Returns the dims whose typed value is not a number inside the plausible range. */
export function invalidDims(values: DimValues): BodyDim[] {
  return BODY_DIMS.filter((d) => {
    const n = Number(values[d]);
    return (
      values[d].trim() === '' ||
      !Number.isFinite(n) ||
      n < BODY_RANGES[d][0] ||
      n > BODY_RANGES[d][1]
    );
  });
}

interface Props {
  values: DimValues;
  onChange: (dim: BodyDim, value: string) => void;
  invalid: readonly BodyDim[];
  /** Optional "about X–Y cm" hint per dim (camera estimates). */
  ranges?: Partial<Record<BodyDim, string>>;
}

/** One cm input per body dimension, with a diagram and tape-measure guide. */
export function MeasurementFields({ values, onChange, invalid, ranges }: Props) {
  const t = useTranslations('measure');
  return (
    <ul className="space-y-5">
      {BODY_DIMS.map((d) => (
        <li key={d} className="flex gap-3">
          <BodyDiagram dim={d} label={t('diagramLabel', { dim: t(`dims.${d}.label`) })} />
          <div className="flex-1 space-y-1">
            <Field
              name={d}
              label={`${t(`dims.${d}.label`)} (${t('cm')})`}
              hint={
                <>
                  {ranges?.[d] ? (
                    <span className="block font-semibold text-ink">{ranges[d]}</span>
                  ) : null}
                  {t(`dims.${d}.how`)}
                </>
              }
              type="number"
              inputMode="decimal"
              step="any"
              min={BODY_RANGES[d][0]}
              max={BODY_RANGES[d][1]}
              value={values[d]}
              onChange={(e) => onChange(d, e.target.value)}
              error={
                invalid.includes(d)
                  ? t('rangeError', { min: BODY_RANGES[d][0], max: BODY_RANGES[d][1] })
                  : undefined
              }
              required
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
