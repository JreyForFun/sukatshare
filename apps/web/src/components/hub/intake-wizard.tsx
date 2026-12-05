'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CATEGORIES, SLEEVES, categoryGroup, type Category, type Sleeve } from '@sukatshare/shared';
import { intakeItemAction } from '@/app/actions/inventory';
import { RadioGroup } from '@/components/forms/choice';
import { FormAlert } from '@/components/forms/form-alert';
import { SelectField } from '@/components/forms/select-field';
import { SubmitButton } from '@/components/forms/submit-button';
import { useFormErrors } from '@/components/forms/use-form-errors';
import { Button } from '@/components/ui/button';
import { IDLE } from '@/lib/form-state';
import { GarmentFields } from './garment-fields';
import { IntakeReview } from './intake-review';
import { ItemDetailsFields } from './item-details-fields';
import { PhotoField } from './photo-field';

/** Bottoms have no sleeves; only tops and blazers ask for a sleeve type. */
const hasSleeves = (c: Category) => categoryGroup(c) !== 'bottom';

const STEPS = ['category', 'measure', 'details', 'photo', 'review'] as const;
type Step = (typeof STEPS)[number];

const STEP_OF_FIELD: Record<string, Step> = {
  hubId: 'category',
  category: 'category',
  sleeve: 'category',
  photo: 'photo',
};
const stepForField = (f: string): Step =>
  f.startsWith('dim_') ? 'measure' : (STEP_OF_FIELD[f] ?? 'details');

export interface IntakeOptions {
  hubs: readonly { id: string; name: string }[];
  donations: readonly { id: string; hubId: string; label: string }[];
}

const isCategory = (v: string): v is Category => (CATEGORIES as readonly string[]).includes(v);
const isSleeve = (v: string): v is Sleeve => (SLEEVES as readonly string[]).includes(v);

export function IntakeWizard({ hubs, donations }: IntakeOptions) {
  const t = useTranslations('intake');
  const tc = useTranslations('catalog');
  const [state, action] = useActionState(intakeItemAction, IDLE);
  const e = useFormErrors(state);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>('category');
  const [category, setCategory] = useState<Category>('polo');
  const [sleeve, setSleeve] = useState<Sleeve>('short');
  const [hubId, setHubId] = useState<string>(hubs[0]?.id ?? '');
  const [snapshot, setSnapshot] = useState<FormData | null>(null);
  const index = STEPS.indexOf(step);

  // After a server error, jump to the first step that has a field error
  // (adjusting state during render when a new action result arrives).
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    const fields = Object.keys(state.fieldErrors ?? {});
    const target = STEPS.find((st) => fields.some((f) => stepForField(f) === st));
    if (target) setStep(target);
  }

  // Move focus to the step heading so screen readers announce the new step.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const go = (to: Step) => {
    if (to === 'review' && formRef.current) setSnapshot(new FormData(formRef.current));
    setStep(to);
  };

  const next = () => {
    const section = formRef.current?.querySelector<HTMLElement>(`[data-step="${step}"]`);
    const invalid = Array.from(
      section?.querySelectorAll<HTMLInputElement>('input, select, textarea') ?? [],
    ).find((el) => !el.checkValidity());
    if (invalid) {
      invalid.reportValidity();
      invalid.focus();
      return;
    }
    const to = STEPS[index + 1];
    if (to) go(to);
  };

  const hubDonations = donations.filter((d) => d.hubId === hubId);

  return (
    <form ref={formRef} action={action} className="space-y-6" noValidate>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-muted">
          {t('stepOf', { current: index + 1, total: STEPS.length })}
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold">
          {t(`steps.${step}`)}
        </h2>
      </div>
      <FormAlert message={e.summary} state={state} />

      <div data-step="category" hidden={step !== 'category'} className="space-y-4">
        {hubs.length > 1 ? (
          <SelectField
            name="hubId"
            label={t('hub')}
            value={hubId}
            onChange={(ev) => setHubId(ev.target.value)}
            error={e.field('hubId')}
            options={hubs.map((h) => ({ value: h.id, label: h.name }))}
          />
        ) : (
          <input type="hidden" name="hubId" value={hubId} />
        )}
        <RadioGroup
          name="category"
          legend={t('category')}
          defaultValue={category}
          onChange={(v) => isCategory(v) && setCategory(v)}
          error={e.field('category')}
          options={CATEGORIES.map((c) => ({ value: c, label: tc(`category.${c}`) }))}
        />
        {hasSleeves(category) ? (
          <RadioGroup
            key={`sleeve-${category}`}
            name="sleeve"
            legend={t('sleeve')}
            defaultValue={sleeve === 'none' ? 'short' : sleeve}
            onChange={(v) => isSleeve(v) && setSleeve(v)}
            error={e.field('sleeve')}
            options={SLEEVES.filter((s) => s !== 'none').map((s) => ({
              value: s,
              label: tc(`sleeve.${s}`),
            }))}
          />
        ) : (
          <input type="hidden" name="sleeve" value="none" />
        )}
      </div>

      <div data-step="measure" hidden={step !== 'measure'} className="space-y-4">
        <p>{t('measureIntro')}</p>
        <GarmentFields
          category={category}
          sleeve={hasSleeves(category) ? sleeve : 'none'}
          value={e.value}
          error={e.field}
        />
      </div>

      <div data-step="details" hidden={step !== 'details'} className="space-y-4">
        <ItemDetailsFields value={e.value} error={e.field} />
        {hubDonations.length > 0 ? (
          <SelectField
            name="donationId"
            label={t('donation')}
            defaultValue={e.value('donationId')}
            placeholder={t('noDonation')}
            error={e.field('donationId')}
            options={hubDonations.map((d) => ({ value: d.id, label: d.label }))}
          />
        ) : null}
      </div>

      <div data-step="photo" hidden={step !== 'photo'} className="space-y-4">
        <PhotoField
          label={t('photo')}
          hint={t('photoHint')}
          serverError={e.field('photo')}
          reselect={state.status === 'error'}
        />
      </div>

      {step === 'review' && snapshot ? (
        <div data-step="review" className="space-y-4">
          <p>{t('reviewIntro')}</p>
          <IntakeReview data={snapshot} hubs={hubs} donations={donations} onEdit={go} />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {index > 0 ? (
          <Button type="button" variant="secondary" onClick={() => go(STEPS[index - 1]!)}>
            {t('back')}
          </Button>
        ) : null}
        {step === 'review' ? (
          <SubmitButton pendingLabel={t('saving')}>{t('save')}</SubmitButton>
        ) : (
          <Button type="button" onClick={next}>
            {t('next')}
          </Button>
        )}
      </div>
    </form>
  );
}
