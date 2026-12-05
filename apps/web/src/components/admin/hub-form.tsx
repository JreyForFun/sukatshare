'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { HUB_KINDS } from '@sukatshare/shared';
import type { Hub } from '@sukatshare/db';
import { Checkbox } from '@/components/forms/choice';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { FormStatus } from '@/components/forms/form-status';
import { SelectField } from '@/components/forms/select-field';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE, type FormState } from '@/lib/form-state';

type HubAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Create or edit a hub. When `hub` is given the form starts with its values. */
export function HubForm({ action, hub }: { action: HubAction; hub?: Hub }) {
  const t = useTranslations('adminHubs');
  const tk = useTranslations('catalog.hubKind');
  const [state, formAction] = useActionState(action, IDLE);
  const e = useFormErrors(state);
  const initial = (k: keyof Hub): string => {
    if (state.values) return e.value(k);
    const v = hub?.[k];
    return v === null || v === undefined ? '' : String(v);
  };
  const activeDefault = state.values ? e.value('active') === 'on' : (hub?.active ?? true);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormAlert message={e.summary} state={state} />
      <FormStatus message={e.success} />
      <Field
        name="name"
        label={t('name')}
        defaultValue={initial('name')}
        error={e.field('name')}
        required
      />
      <SelectField
        key={`kind-${initial('kind')}`}
        name="kind"
        label={t('kind')}
        defaultValue={initial('kind')}
        placeholder=""
        options={HUB_KINDS.map((k) => ({ value: k, label: tk(k) }))}
        error={e.field('kind')}
        required
      />
      <Field
        name="address"
        label={t('address')}
        defaultValue={initial('address')}
        error={e.field('address')}
        required
      />
      <Field
        name="city"
        label={t('city')}
        defaultValue={initial('city')}
        error={e.field('city')}
        required
      />
      <Field
        name="hours"
        label={t('hours')}
        hint={t('hoursHint')}
        defaultValue={initial('hours')}
        error={e.field('hours')}
      />
      <Field
        name="contact"
        label={t('contact')}
        defaultValue={initial('contact')}
        error={e.field('contact')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="lat"
          label={t('lat')}
          inputMode="decimal"
          defaultValue={initial('lat')}
          error={e.field('lat')}
        />
        <Field
          name="lng"
          label={t('lng')}
          inputMode="decimal"
          defaultValue={initial('lng')}
          error={e.field('lng')}
        />
      </div>
      <Checkbox
        key={`active-${String(activeDefault)}`}
        name="active"
        label={t('active')}
        defaultChecked={activeDefault}
      />
      <SubmitButton pendingLabel={t('saving')}>{hub ? t('save') : t('create')}</SubmitButton>
    </form>
  );
}
