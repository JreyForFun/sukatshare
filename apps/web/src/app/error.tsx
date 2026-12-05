'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

/** Friendly fallback for errors thrown while rendering a route. Details stay on the server. */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('errors');
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <div role="alert" className="mx-auto max-w-xl space-y-4">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold">
        {t('errorTitle')}
      </h1>
      <p>{t('errorBody')}</p>
      {error.digest ? (
        <p className="text-sm text-muted">{t('errorRef', { ref: error.digest })}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="button" onClick={reset}>
          {t('tryAgain')}
        </Button>
        <Link href="/" className="inline-flex min-h-touch items-center underline">
          {t('backHome')}
        </Link>
      </div>
    </div>
  );
}
