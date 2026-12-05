'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { signUpAction } from '@/app/actions/auth';
import { IDLE } from '@/lib/form-state';
import { Field } from '@/components/forms/field';
import { RadioGroup } from '@/components/forms/choice';
import { FormAlert } from '@/components/forms/form-alert';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';

export function SignUpForm({ defaultRole }: { defaultRole: 'seeker' | 'donor' }) {
  const t = useTranslations('auth');
  const [state, action] = useActionState(signUpAction, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert message={e.summary} state={state} />
      <RadioGroup
        key={`role-${e.value('role')}`}
        name="role"
        legend={t('roleLegend')}
        defaultValue={e.value('role') || defaultRole}
        error={e.field('role')}
        options={[
          { value: 'seeker', label: t('roleSeeker'), description: t('roleSeekerHint') },
          { value: 'donor', label: t('roleDonor'), description: t('roleDonorHint') },
        ]}
      />
      <Field
        name="name"
        label={t('name')}
        autoComplete="name"
        required
        defaultValue={e.value('name')}
        error={e.field('name')}
      />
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
        hint={t('passwordHint')}
        autoComplete="new-password"
        required
        minLength={10}
        error={e.field('password')}
      />
      <SubmitButton size="lg" className="w-full" pendingLabel={t('working')}>
        {t('signUpSubmit')}
      </SubmitButton>
    </form>
  );
}
