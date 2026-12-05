'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { FEEDBACK_RESULTS } from '@sukatshare/shared';
import { feedbackAction } from '@/app/actions/reservations';
import { useAnnounce } from '@/components/forms/announcer';
import { RadioGroup } from '@/components/forms/choice';
import { FormAlert } from '@/components/forms/form-alert';
import { SubmitButton } from '@/components/forms/submit-button';
import { TextareaField } from '@/components/forms/textarea-field';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { IDLE, type FormState } from '@/lib/form-state';

/** "Did it fit?" after pickup. The answer calibrates future fit advice. */
export function FeedbackForm({
  reservationId,
  focusId,
}: {
  reservationId: string;
  /** The card heading, focused after a successful answer (this form then disappears). */
  focusId: string;
}) {
  const t = useTranslations('reservations');
  const ts = useTranslations('forms.success');
  const announce = useAnnounce();
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const next = await feedbackAction(prev, fd);
    if (next.status === 'success') announce(ts('feedbackThanks'), focusId);
    return next;
  }, IDLE);
  const e = useFormErrors(state);
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormAlert message={e.summary} state={state} />
      <input type="hidden" name="reservationId" value={reservationId} />
      <RadioGroup
        name="result"
        legend={t('feedbackTitle')}
        options={FEEDBACK_RESULTS.map((r) => ({ value: r, label: t(`feedback.${r}`) }))}
        error={e.field('result')}
      />
      <TextareaField
        name="comment"
        label={t('comment')}
        hint={t('commentHint')}
        maxLength={500}
        error={e.field('comment')}
      />
      <SubmitButton pendingLabel={t('sending')}>{t('sendFeedback')}</SubmitButton>
    </form>
  );
}
