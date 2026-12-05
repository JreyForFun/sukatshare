'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { pledgeAction } from '@/app/actions/donations';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { FormStatus } from '@/components/forms/form-status';
import { SelectField } from '@/components/forms/select-field';
import { SubmitButton } from '@/components/forms/submit-button';
import { TextareaField } from '@/components/forms/textarea-field';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE } from '@/lib/form-state';

export function PledgeForm({ hubs }: { hubs: readonly { id: string; label: string }[] }) {
  const t = useTranslations('donate');
  const [state, action] = useActionState(pledgeAction, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={e.summary} state={state} />
      <FormStatus message={e.success} />
      <SelectField
        key={`hub-${e.value('hubId')}`}
        name="hubId"
        label={t('hub')}
        defaultValue={e.value('hubId')}
        placeholder={t('chooseHub')}
        options={hubs.map((h) => ({ value: h.id, label: h.label }))}
        error={e.field('hubId')}
        required
      />
      <TextareaField
        name="description"
        label={t('description')}
        hint={t('descriptionHint')}
        defaultValue={e.value('description')}
        error={e.field('description')}
        maxLength={500}
        required
      />
      <Field
        name="estItems"
        type="number"
        inputMode="numeric"
        min="1"
        max="200"
        label={t('estItems')}
        defaultValue={e.value('estItems')}
        error={e.field('estItems')}
        className="max-w-32"
        required
      />
      <SubmitButton pendingLabel={t('submitting')}>{t('submit')}</SubmitButton>
    </form>
  );
}
