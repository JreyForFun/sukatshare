'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { FormStatus } from '@/components/forms/form-status';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE, type FormState } from '@/lib/form-state';

export function StaffForm({
  action,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const t = useTranslations('adminHubs');
  const [state, formAction] = useActionState(action, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormAlert message={e.summary} state={state} />
      <FormStatus message={e.success} />
      <Field
        id="staff-name"
        name="name"
        label={t('staffName')}
        autoComplete="off"
        defaultValue={e.value('name')}
        error={e.field('name')}
        required
      />
      <Field
        id="staff-email"
        name="email"
        type="email"
        label={t('staffEmail')}
        autoComplete="off"
        defaultValue={e.value('email')}
        error={e.field('email')}
        required
      />
      <Field
        id="staff-password"
        name="password"
        type="password"
        label={t('staffPassword')}
        hint={t('staffPasswordHint')}
        autoComplete="new-password"
        error={e.field('password')}
        required
      />
      <SubmitButton pendingLabel={t('saving')}>{t('createStaff')}</SubmitButton>
    </form>
  );
}
