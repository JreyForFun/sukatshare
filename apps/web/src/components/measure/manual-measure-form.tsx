'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BODY_DIMS, type BodyDim, type MeasurementPayload } from '@sukatshare/shared';
import { FormAlert } from '@/components/forms/form-alert';
import { Button } from '@/components/ui/button';
import { invalidDims, MeasurementFields, type DimValues } from './measurement-fields';
import { useSaveMeasurements } from './use-save-measurements';

/** Typical error for a careful tape measurement at home (cm). */
const TAPE_UNCERTAINTY = 1.5;
const EMPTY = Object.fromEntries(BODY_DIMS.map((d) => [d, ''])) as Record<BodyDim, string>;

export function ManualMeasureForm() {
  const t = useTranslations('measure');
  const { save, pending, error } = useSaveMeasurements();
  const [values, setValues] = useState<DimValues>(EMPTY);
  const [invalid, setInvalid] = useState<BodyDim[]>([]);
  const [attempt, setAttempt] = useState<object>({});
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setAttempt({});
    const bad = invalidDims(values);
    setInvalid(bad);
    if (bad.length) return;
    save({
      calibrated: false,
      values: Object.fromEntries(
        BODY_DIMS.map((d) => [
          d,
          {
            value: Number(values[d]),
            uncertainty: d === 'height' ? 0 : TAPE_UNCERTAINTY,
            source: 'manual',
          },
        ]),
      ) as MeasurementPayload['values'],
    });
  };
  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormAlert
        state={attempt}
        message={
          error ? t(`saveErrors.${error}`) : invalid.length ? t('saveErrors.invalid') : undefined
        }
      />
      <MeasurementFields
        values={values}
        invalid={invalid}
        onChange={(d, v) => setValues((prev) => ({ ...prev, [d]: v }))}
      />
      <Button type="submit" disabled={pending} aria-disabled={pending}>
        {pending ? t('saving') : t('save')}
      </Button>
    </form>
  );
}
