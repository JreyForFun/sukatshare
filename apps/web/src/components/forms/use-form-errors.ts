'use client';

import { useTranslations } from 'next-intl';
import type { FormState } from '@/lib/form-state';

/** Translates FormState error keys; shows a summary when only field errors exist. */
export function useFormErrors(state: FormState) {
  const t = useTranslations('forms.errors');
  const field = (name: string): string | undefined => {
    const key = state.fieldErrors?.[name];
    return key ? t(key as never) : undefined;
  };
  const summary = state.message
    ? t(state.message as never)
    : state.fieldErrors
      ? t('fixBelow')
      : undefined;
  return { field, summary, value: (name: string) => state.values?.[name] ?? '' };
}
