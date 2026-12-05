'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { CATEGORIES, type Category, type ImpactSetting } from '@sukatshare/shared';
import { saveImpactSettingsAction } from '@/app/actions/admin-impact';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { FormStatus } from '@/components/forms/form-status';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE } from '@/lib/form-state';

export function ImpactSettingsForm({ settings }: { settings: Record<Category, ImpactSetting> }) {
  const t = useTranslations('adminImpact');
  const tc = useTranslations('catalog');
  const [state, action] = useActionState(saveImpactSettingsAction, IDLE);
  const e = useFormErrors(state);
  const value = (name: string, fallback: number) => state.values?.[name] ?? String(fallback);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={e.summary} state={state} />
      <FormStatus message={e.success} />
      {CATEGORIES.map((c) => (
        <fieldset key={c} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2">
          <legend className="px-1 font-bold">{tc(`category.${c}`)}</legend>
          <Field
            key={`w-${c}-${value(`weight_${c}`, settings[c].avgWeightKg)}`}
            id={`weight_${c}`}
            name={`weight_${c}`}
            label={t('weight')}
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            defaultValue={value(`weight_${c}`, settings[c].avgWeightKg)}
            error={e.field(`weight_${c}`)}
          />
          <Field
            key={`p-${c}-${value(`price_${c}`, settings[c].avgNewPricePhp)}`}
            id={`price_${c}`}
            name={`price_${c}`}
            label={t('price')}
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            defaultValue={value(`price_${c}`, settings[c].avgNewPricePhp)}
            error={e.field(`price_${c}`)}
          />
        </fieldset>
      ))}
      <SubmitButton pendingLabel={t('saving')}>{t('save')}</SubmitButton>
    </form>
  );
}
