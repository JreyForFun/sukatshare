'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { signInAction } from '@/app/actions/auth';
import { IDLE } from '@/lib/form-state';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';

export function SignInForm({ next }: { next: string }) {
  const t = useTranslations('auth');
  const [state, action] = useActionState(signInAction, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert message={e.summary} state={state} />
      <input type="hidden" name="next" value={next} />
      <Field
        name="email"
        type="email"
        label={t('email')}
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={e.value('email')}
        error={e.field('email')}
      />
      <Field
        name="password"
        type="password"
        label={t('password')}
        autoComplete="current-password"
        required
        error={e.field('password')}
      />
      <SubmitButton size="lg" className="w-full" pendingLabel={t('working')}>
        {t('signInSubmit')}
      </SubmitButton>
    </form>
  );
}
