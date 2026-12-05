'use client';

import { useState, type ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/forms/field';

/** Must match MAX_PHOTO_BYTES on the server; checked here so big files never hit the body limit. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/webp';

interface Props {
  label: string;
  hint: string;
  serverError?: string;
  /** Shown when a previous submit failed: file inputs are cleared after every action. */
  reselect?: boolean;
}

export function PhotoField({ label, hint, serverError, reselect }: Props) {
  const t = useTranslations('forms.errors');
  const ti = useTranslations('intake');
  const [error, setError] = useState<string | undefined>();
  const onChange = (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (file && file.size > MAX_PHOTO_BYTES) {
      ev.target.value = '';
      setError(t('photoTooLarge'));
      return;
    }
    if (file && !ACCEPT.split(',').includes(file.type)) {
      ev.target.value = '';
      setError(t('photoType'));
      return;
    }
    setError(undefined);
  };
  return (
    <div className="space-y-2">
      {reselect ? <p className="font-semibold text-warn">{ti('photoReselect')}</p> : null}
      <Field
        name="photo"
        type="file"
        accept={ACCEPT}
        label={label}
        hint={hint}
        error={error ?? serverError}
        onChange={onChange}
        className="py-3"
      />
    </div>
  );
}
