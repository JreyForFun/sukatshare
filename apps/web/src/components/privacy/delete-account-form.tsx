'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { deleteAccountAction } from '@/app/actions/privacy';
import { IDLE } from '@/lib/form-state';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';

export function DeleteAccountForm({ email }: { email: string }) {
  const t = useTranslations('privacy');
  const [state, action] = useActionState(deleteAccountAction, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={e.summary} state={state} />
      <Field
        name="confirmEmail"
        type="email"
        label={t('confirmLabel', { email })}
        autoComplete="off"
        error={e.field('confirmEmail')}
      />
      <SubmitButton variant="danger" pendingLabel={t('deleting')}>
        {t('deleteSubmit')}
      </SubmitButton>
    </form>
  );
}
