'use client';

import { useActionState, useEffect, useRef } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { pickupAction, type PickupState } from '@/app/actions/pickup';
import { Field } from '@/components/forms/field';
import { FormAlert } from '@/components/forms/form-alert';
import { FormStatus } from '@/components/forms/form-status';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { Card } from '@/components/ui/card';

const INITIAL: PickupState = { status: 'idle' };

/** Staff enter a pickup code, see the matching reservation and hand the item over. */
export function PickupPanel() {
  const t = useTranslations('pickup');
  const tc = useTranslations('catalog');
  const ti = useTranslations('item');
  const format = useFormatter();
  const [state, action] = useActionState(pickupAction, INITIAL);
  const e = useFormErrors(state);
  const foundRef = useRef<HTMLHeadingElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const candidates = state.candidates ?? [];

  useEffect(() => {
    if (state.candidates?.length) foundRef.current?.focus();
    // After a hand-over the next seeker's code goes in the (now empty) field.
    else if (state.status === 'success') codeRef.current?.focus();
  }, [state]);

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-4" noValidate>
        <FormAlert message={e.summary} state={state} />
        <FormStatus message={e.success} />
        <Field
          key={state.status === 'success' ? 'code-done' : 'code'}
          ref={codeRef}
          name="code"
          label={t('codeLabel')}
          // After a hand-over focus returns here; the hint carries the result so it is read out.
          hint={e.success ? `${e.success} ${t('codeHint')}` : t('codeHint')}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          defaultValue={state.status === 'success' ? '' : e.value('code')}
          error={e.field('code')}
          className="max-w-56 font-mono text-xl uppercase tracking-widest"
          required
        />
        <SubmitButton name="intent" value="lookup" pendingLabel={t('finding')}>
          {t('find')}
        </SubmitButton>
      </form>
      {candidates.length ? (
        <section aria-labelledby="pickup-found" className="space-y-3">
          <h2 id="pickup-found" ref={foundRef} tabIndex={-1} className="text-xl font-bold">
            {t('found')}
          </h2>
          <ul className="space-y-3">
            {candidates.map((c) => (
              <li key={c.id}>
                <Card className="space-y-2">
                  <h3 className="text-lg font-bold">
                    {ti('title', { category: tc(`category.${c.category}`), size: c.sizeLabel })}
                  </h3>
                  <p>{t('forSeeker', { name: c.seekerName ?? t('unknownSeeker') })}</p>
                  <p className="text-sm text-muted">
                    {c.hubName} ·{' '}
                    {t('until', {
                      date: format.dateTime(new Date(c.expiresAt), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }),
                    })}
                  </p>
                  <form action={action}>
                    <input type="hidden" name="code" value={state.code ?? ''} />
                    <input type="hidden" name="reservationId" value={c.id} />
                    <SubmitButton name="intent" value="collect" pendingLabel={t('handingOver')}>
                      {t('handOver')}
                      <span className="sr-only">
                        :{' '}
                        {ti('title', { category: tc(`category.${c.category}`), size: c.sizeLabel })}
                      </span>
                    </SubmitButton>
                  </form>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
