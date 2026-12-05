'use client';

import { useTranslations } from 'next-intl';
import { AUDIENCES, CONDITIONS, STYLES } from '@sukatshare/shared';
import { RadioGroup } from '@/components/forms/choice';
import { Field } from '@/components/forms/field';
import { SelectField } from '@/components/forms/select-field';
import { TextareaField } from '@/components/forms/textarea-field';

interface Props {
  value: (name: string) => string;
  error: (name: string) => string | undefined;
}

/** Condition, size label, audience, cut, school name and notes (shared by intake and edit). */
export function ItemDetailsFields({ value, error }: Props) {
  const t = useTranslations('intake');
  const tc = useTranslations('catalog');
  return (
    <div className="space-y-4">
      <RadioGroup
        key={`condition-${value('condition')}`}
        name="condition"
        legend={t('condition')}
        defaultValue={value('condition')}
        error={error('condition')}
        options={CONDITIONS.map((c) => ({ value: c, label: tc(`condition.${c}`) }))}
      />
      <Field
        name="sizeLabel"
        label={t('sizeLabel')}
        hint={t('sizeLabelHint')}
        defaultValue={value('sizeLabel')}
        error={error('sizeLabel')}
        maxLength={20}
        required
      />
      <SelectField
        key={`audience-${value('audience')}`}
        name="audience"
        label={t('audience')}
        defaultValue={value('audience')}
        placeholder=""
        error={error('audience')}
        options={AUDIENCES.map((a) => ({ value: a, label: tc(`audience.${a}`) }))}
        required
      />
      <SelectField
        key={`style-${value('style')}`}
        name="style"
        label={t('style')}
        defaultValue={value('style') || 'any'}
        error={error('style')}
        options={STYLES.map((s) => ({ value: s, label: tc(`style.${s}`) }))}
      />
      <Field
        name="schoolName"
        label={t('schoolName')}
        defaultValue={value('schoolName')}
        error={error('schoolName')}
        maxLength={120}
      />
      <TextareaField
        name="notes"
        label={t('notes')}
        defaultValue={value('notes')}
        error={error('notes')}
        maxLength={500}
      />
    </div>
  );
}
