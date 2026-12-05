'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BODY_DIMS, type BodyDim, type MeasurementPayload } from '@sukatshare/shared';
import { FormAlert } from '@/components/forms/form-alert';
import { Button } from '@/components/ui/button';
import { invalidDims, MeasurementFields, type DimValues } from './measurement-fields';
import { useSaveMeasurements } from './use-save-measurements';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Camera estimates with ranges; any value the user edits becomes a manual value. */
export function MeasurementReview({
  estimate,
  onRetake,
}: {
  estimate: MeasurementPayload;
  onRetake: () => void;
}) {
  const t = useTranslations('measure');
  const { save, pending, error } = useSaveMeasurements();
  const initial = Object.fromEntries(
    BODY_DIMS.map((d) => [d, String(estimate.values[d].value)]),
  ) as Record<BodyDim, string>;
  const [values, setValues] = useState<DimValues>(initial);
  const [invalid, setInvalid] = useState<BodyDim[]>([]);
  const [attempt, setAttempt] = useState<object>({});
  const ranges = Object.fromEntries(
    BODY_DIMS.filter((d) => estimate.values[d].uncertainty > 0).map((d) => {
      const v = estimate.values[d];
      return [
        d,
        t('range', { low: round1(v.value - v.uncertainty), high: round1(v.value + v.uncertainty) }),
      ];
    }),
  );

  const submit = () => {
    if (pending) return; // stays focusable while saving; extra clicks are ignored
    setAttempt({});
    const bad = invalidDims(values);
    setInvalid(bad);
    if (bad.length) return;
    const payload: MeasurementPayload = {
      calibrated: false,
      values: Object.fromEntries(
        BODY_DIMS.map((d) => {
          const typed = Number(values[d]);
          const est = estimate.values[d];
          const edited = typed !== est.value;
          return [d, edited ? { value: typed, uncertainty: 1.5, source: 'manual' } : est];
        }),
      ) as MeasurementPayload['values'],
    };
    save(payload);
  };

  return (
    <div className="space-y-6">
      <p>{t('reviewIntro')}</p>
      <FormAlert
        state={attempt}
        message={
          error ? t(`saveErrors.${error}`) : invalid.length ? t('saveErrors.invalid') : undefined
        }
      />
      <MeasurementFields
        values={values}
        invalid={invalid}
        ranges={ranges}
        onChange={(d, v) => setValues((prev) => ({ ...prev, [d]: v }))}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={submit} aria-disabled={pending}>
          <span aria-live="polite">{pending ? t('saving') : t('save')}</span>
        </Button>
        <Button type="button" variant="secondary" onClick={onRetake}>
          {t('retake')}
        </Button>
      </div>
    </div>
  );
}
