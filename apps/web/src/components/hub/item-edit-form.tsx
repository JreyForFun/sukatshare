'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SLEEVES, categoryGroup, type Category, type Sleeve } from '@sukatshare/shared';
import { RadioGroup } from '@/components/forms/choice';
import { FormAlert } from '@/components/forms/form-alert';
import { FormStatus } from '@/components/forms/form-status';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE, type FormState } from '@/lib/form-state';
import { GarmentFields } from './garment-fields';
import { ItemDetailsFields } from './item-details-fields';
import { PhotoField } from './photo-field';

interface Props {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  category: Category;
  initial: Readonly<Record<string, string>>;
}

const isSleeve = (v: string): v is Sleeve => (SLEEVES as readonly string[]).includes(v);

/** Edit an item's details and measurements. Category is fixed after intake. */
export function ItemEditForm({ action, category, initial }: Props) {
  const t = useTranslations('item');
  const ti = useTranslations('intake');
  const tc = useTranslations('catalog');
  const [state, formAction] = useActionState(action, IDLE);
  const e = useFormErrors(state);
  const value = (k: string) => (state.values ? e.value(k) : (initial[k] ?? ''));
  const initialSleeve = initial.sleeve ?? '';
  const [sleeve, setSleeve] = useState<Sleeve>(isSleeve(initialSleeve) ? initialSleeve : 'none');
  return (
    <form action={formAction} className="space-y-6" noValidate>
      <FormAlert message={e.summary} state={state} />
      <FormStatus message={e.success} />
      <input type="hidden" name="category" value={category} />
      {categoryGroup(category) === 'bottom' ? (
        <input type="hidden" name="sleeve" value="none" />
      ) : (
        <RadioGroup
          name="sleeve"
          legend={ti('sleeve')}
          defaultValue={sleeve}
          onChange={(v) => isSleeve(v) && setSleeve(v)}
          error={e.field('sleeve')}
          options={SLEEVES.filter((s) => s !== 'none').map((s) => ({
            value: s,
            label: tc(`sleeve.${s}`),
          }))}
        />
      )}
      <GarmentFields category={category} sleeve={sleeve} value={value} error={e.field} />
      <ItemDetailsFields value={value} error={e.field} />
      <PhotoField
        label={t('replacePhoto')}
        hint={ti('photoHint')}
        serverError={e.field('photo')}
        reselect={state.status === 'error'}
      />
      <SubmitButton pendingLabel={t('saving')}>{t('save')}</SubmitButton>
    </form>
  );
}
