'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { IDLE, type FormState } from '@/lib/form-state';
import { useAnnounce } from './announcer';
import { FormAlert } from './form-alert';
import { SubmitButton } from './submit-button';
import { useFormErrors } from './use-form-errors';

interface Props {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  reservationId: string;
  /** Item name, read by screen readers so repeated buttons are distinguishable. */
  itemLabel: string;
  summary: string;
  hint: string;
  confirm: string;
  pendingLabel: string;
  /** Element to focus after success (its own control disappears). */
  focusId: string;
}

/** Disclosure-style confirmation for an action on one reservation. */
export function ConfirmAction(p: Props) {
  const announce = useAnnounce();
  const ts = useTranslations('forms.success');
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const next = await p.action(prev, fd);
    if (next.status === 'success' && next.message) announce(ts(next.message as never), p.focusId);
    return next;
  }, IDLE);
  const e = useFormErrors(state);
  return (
    <details className="space-y-2">
      <summary className="min-h-touch cursor-pointer py-2 font-semibold underline">
        {p.summary}
        <span className="sr-only">: {p.itemLabel}</span>
      </summary>
      <p className="text-sm text-muted">{p.hint}</p>
      <form action={action} className="space-y-2">
        <FormAlert message={e.summary} state={state} />
        <input type="hidden" name="reservationId" value={p.reservationId} />
        <SubmitButton variant="secondary" pendingLabel={p.pendingLabel}>
          {p.confirm}
          <span className="sr-only">: {p.itemLabel}</span>
        </SubmitButton>
      </form>
    </details>
  );
}
