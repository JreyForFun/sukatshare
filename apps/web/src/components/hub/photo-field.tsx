'use client';

import { useState, type ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/forms/field';
import { shrinkPhoto } from '@/lib/shrink-photo';

/** Must match MAX_PHOTO_BYTES on the server; checked here so big files never hit the body limit. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/webp';

/** A FileList holding one file, to put the shrunk photo back into the form's file input. */
function filesOf(file: File): FileList {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  return transfer.files;
}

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
  const onChange = async (ev: ChangeEvent<HTMLInputElement>) => {
    const input = ev.currentTarget;
    const picked = input.files?.[0];
    if (!picked) return setError(undefined);
    if (!ACCEPT.split(',').includes(picked.type)) {
      input.value = '';
      setError(t('photoType'));
      return;
    }
    // Big phone photos are shrunk first, so they fit the upload limit instead of being refused.
    const file = await shrinkPhoto(picked);
    if (input.files?.[0] !== picked) return; // another photo was picked meanwhile
    if (file.size > MAX_PHOTO_BYTES) {
      input.value = '';
      setError(t('photoTooLarge'));
      return;
    }
    if (file !== picked) input.files = filesOf(file);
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
        onChange={(ev) => void onChange(ev)}
        className="py-3"
      />
    </div>
  );
}
