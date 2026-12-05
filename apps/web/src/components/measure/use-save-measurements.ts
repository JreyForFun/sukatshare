'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { MeasurementPayload } from '@sukatshare/shared';
import { saveMeasurementsAction, type SaveMeasurementsResult } from '@/app/actions/measurements';

type SaveError = Extract<SaveMeasurementsResult, { ok: false }>['error'];

/** Calls the save action and goes to the measurements page on success. */
export function useSaveMeasurements() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<SaveError | null>(null);
  const save = (payload: MeasurementPayload) => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await saveMeasurementsAction(payload);
        if (res.ok) router.push('/me/measurements?saved=1');
        else setError(res.error);
      } catch {
        setError('saveFailed');
      }
    });
  };
  return { save, pending, error };
}
