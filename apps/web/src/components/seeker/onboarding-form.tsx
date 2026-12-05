'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AGE_BANDS, PURPOSES, isMinorAgeBand, type AgeBand } from '@sukatshare/shared';
import { onboardingAction } from '@/app/actions/onboarding';
import { IDLE } from '@/lib/form-state';
import { Field } from '@/components/forms/field';
import { Checkbox, RadioGroup } from '@/components/forms/choice';
import { FormAlert } from '@/components/forms/form-alert';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';

export function OnboardingForm() {
  const t = useTranslations('onboarding');
  const [state, action] = useActionState(onboardingAction, IDLE);
  const e = useFormErrors(state);
  const [ageBand, setAgeBand] = useState<string>(e.value('ageBand'));
  const minor =
    (AGE_BANDS as readonly string[]).includes(ageBand) && isMinorAgeBand(ageBand as AgeBand);

  return (
    <form action={action} className="space-y-6" noValidate>
      <FormAlert message={e.summary} state={state} />
      <RadioGroup
        key={`age-${e.value('ageBand')}`}
        name="ageBand"
        legend={t('ageLegend')}
        defaultValue={e.value('ageBand')}
        error={e.field('ageBand')}
        onChange={setAgeBand}
        options={AGE_BANDS.map((b) => ({ value: b, label: t(`age.${b}`) }))}
      />
      <RadioGroup
        key={`purpose-${e.value('purpose')}`}
        name="purpose"
        legend={t('purposeLegend')}
        defaultValue={e.value('purpose')}
        error={e.field('purpose')}
        options={PURPOSES.map((p) => ({ value: p, label: t(`purpose.${p}`) }))}
      />

      {minor ? (
        <section
          aria-labelledby="guardian-title"
          className="space-y-4 rounded-xl border-2 border-warn bg-warn-soft p-4"
        >
          <h2 id="guardian-title" className="text-lg font-bold">
            {t('guardianTitle')}
          </h2>
          <p>{t('guardianBody')}</p>
          <Field
            name="guardianName"
            label={t('guardianName')}
            autoComplete="off"
            defaultValue={e.value('guardianName')}
            error={e.field('guardianName')}
          />
          <Field
            name="guardianContact"
            label={t('guardianContact')}
            hint={t('guardianContactHint')}
            autoComplete="off"
            defaultValue={e.value('guardianContact')}
            error={e.field('guardianContact')}
          />
          <Checkbox
            name="guardianConsent"
            label={t('guardianConsent')}
            error={e.field('guardianConsent')}
            defaultChecked={e.value('guardianConsent') === 'on'}
          />
        </section>
      ) : null}

      <section aria-labelledby="consent-title" className="space-y-3">
        <h2 id="consent-title" className="text-lg font-bold">
          {t('consentTitle')}
        </h2>
        <Checkbox
          name="privacyConsent"
          label={t('privacyConsent')}
          error={e.field('privacyConsent')}
          defaultChecked={e.value('privacyConsent') === 'on'}
        />
        <Checkbox
          name="measurementConsent"
          label={t('measurementConsent')}
          error={e.field('measurementConsent')}
          defaultChecked={e.value('measurementConsent') === 'on'}
        />
      </section>

      <SubmitButton size="lg" className="w-full" pendingLabel={t('saving')}>
        {t('submit')}
      </SubmitButton>
    </form>
  );
}
