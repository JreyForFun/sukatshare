'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { reserveAction } from '@/app/actions/reservations';
import { FormAlert } from '@/components/forms/form-alert';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE } from '@/lib/form-state';

export function ReserveForm({ itemId }: { itemId: string }) {
  const t = useTranslations('matches');
  const [state, action] = useActionState(reserveAction, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={action} className="space-y-3">
      <FormAlert message={e.summary} state={state} />
      <input type="hidden" name="itemId" value={itemId} />
      <SubmitButton pendingLabel={t('reserving')}>{t('reserve')}</SubmitButton>
    </form>
  );
}
