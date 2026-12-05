'use client';

import { useTranslations } from 'next-intl';
import type { FormState } from '@/lib/form-state';

/** Translates FormState error keys; shows a summary when only field errors exist. */
export function useFormErrors(state: FormState) {
  const t = useTranslations('forms.errors');
  const ts = useTranslations('forms.success');
  const field = (name: string): string | undefined => {
    const key = state.fieldErrors?.[name];
    return key ? t(key as never) : undefined;
  };
  const isError = state.status === 'error';
  const summary =
    isError && state.message
      ? t(state.message as never)
      : isError && state.fieldErrors
        ? t('fixBelow')
        : undefined;
  const success =
    state.status === 'success' && state.message ? ts(state.message as never) : undefined;
  return { field, summary, success, value: (name: string) => state.values?.[name] ?? '' };
}
