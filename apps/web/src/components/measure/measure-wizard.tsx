'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BODY_RANGES, type MeasurementPayload } from '@sukatshare/shared';
import type { MeasureErrorCode } from '@sukatshare/measure';
import { Field } from '@/components/forms/field';
import { Button } from '@/components/ui/button';
import type { Detection, PoseDetector } from '@/lib/measure/detector';
import { processCaptures } from '@/lib/measure/process';
import { CameraCapture } from './camera-capture';
import { MeasurementReview } from './measurement-review';

const STEPS = ['intro', 'height', 'front', 'side', 'processing', 'review'] as const;
type Step = (typeof STEPS)[number];

/** Loads the detector lazily (MediaPipe is large) or the e2e fake when the server allows it. */
async function loadDetector(useFake: boolean): Promise<PoseDetector> {
  if (useFake) return (await import('@/lib/measure/fake-detector')).createFakeDetector();
  return (await import('@/lib/measure/mediapipe-detector')).createMediaPipeDetector();
}

export function MeasureWizard({ useFakeDetector }: { useFakeDetector: boolean }) {
  const t = useTranslations('measure');
  const [step, setStep] = useState<Step>('intro');
  const [height, setHeight] = useState('');
  const [heightError, setHeightError] = useState(false);
  const [detector, setDetector] = useState<PoseDetector | null>(null);
  const [detectorFailed, setDetectorFailed] = useState(false);
  const [estimate, setEstimate] = useState<MeasurementPayload | null>(null);
  const [measureError, setMeasureError] = useState<MeasureErrorCode | null>(null);
  /** Short confirmation read with the next step's heading (e.g. "Got it."). */
  const [notice, setNotice] = useState<string | null>(null);
  const heightRef = useRef<HTMLInputElement>(null);
  // Captures live only in memory and are dropped right after processing.
  const frontRef = useRef<Detection | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const needsDetector = step === 'front' || step === 'side';

  useEffect(() => {
    if (!needsDetector || detector || detectorFailed) return;
    let cancelled = false;
    loadDetector(useFakeDetector).then(
      (d) => (cancelled ? d.close() : setDetector(d)),
      () => !cancelled && setDetectorFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [needsDetector, detector, detectorFailed, useFakeDetector]);

  useEffect(() => () => detector?.close(), [detector]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const go = (next: Step, nextNotice: string | null = null) => {
    setNotice(nextNotice);
    setStep(next);
  };

  const heightCm = Number(height);
  const submitHeight = () => {
    const [min, max] = BODY_RANGES.height;
    const ok = Number.isFinite(heightCm) && heightCm >= min && heightCm <= max;
    setHeightError(!ok);
    if (ok) go('front');
    else heightRef.current?.focus();
  };

  const onFront = (d: Detection) => {
    frontRef.current = d;
    go('side', t('captured'));
  };

  const onSide = (side: Detection) => {
    const front = frontRef.current;
    frontRef.current = null;
    go('processing', t('captured'));
    // Defer so the processing step paints before the (synchronous) maths runs.
    setTimeout(() => {
      let res: ReturnType<typeof processCaptures> | null = null;
      try {
        res = front ? processCaptures(front, side, heightCm) : null;
      } catch {
        // Unexpected maths failure: show the retake path instead of hanging on "processing".
        res = null;
      }
      if (res?.ok) {
        setEstimate(res.payload);
        setMeasureError(null);
        go('review');
      } else {
        setMeasureError(res ? res.error : 'invalid_input');
      }
    }, 0);
  };

  const retake = () => {
    frontRef.current = null;
    setEstimate(null);
    setMeasureError(null);
    go('front');
  };

  const index = STEPS.indexOf(step);
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p id="measure-step-count" className="text-sm font-semibold text-muted">
          {t('stepOf', { current: index + 1, total: STEPS.length })}
        </p>
        <h2
          ref={headingRef}
          tabIndex={-1}
          aria-describedby={
            notice ? 'measure-step-count measure-step-notice' : 'measure-step-count'
          }
          className="text-xl font-bold"
        >
          {t(`steps.${step}`)}
        </h2>
        {notice ? (
          <p id="measure-step-notice" className="font-semibold text-success">
            {notice}
          </p>
        ) : null}
      </div>

      {step === 'intro' ? (
        <div className="space-y-4">
          <div className="rounded-xl border-2 border-brand bg-brand-soft p-4">
            <h3 className="font-bold">{t('promiseTitle')}</h3>
            <p>{t('promiseBody')}</p>
          </div>
          <h3 className="font-bold">{t('tipsTitle')}</h3>
          <ul className="list-disc space-y-1 pl-6">
            <li>{t('tips.space')}</li>
            <li>{t('tips.clothes')}</li>
            <li>{t('tips.phone')}</li>
          </ul>
          <Button type="button" onClick={() => go('height')}>
            {t('start')}
          </Button>
          <p>
            <Link
              href="/me/measure/manual"
              className="inline-flex min-h-touch items-center underline"
            >
              {t('manualLink')}
            </Link>
          </p>
        </div>
      ) : null}

      {step === 'height' ? (
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submitHeight();
          }}
        >
          <Field
            ref={heightRef}
            name="height"
            label={t('heightLabel')}
            hint={t('heightHint')}
            type="number"
            inputMode="decimal"
            step="any"
            min={BODY_RANGES.height[0]}
            max={BODY_RANGES.height[1]}
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            error={heightError ? t('heightError') : undefined}
            required
          />
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => go('intro')}>
              {t('back')}
            </Button>
            <Button type="submit">{t('next')}</Button>
          </div>
        </form>
      ) : null}

      {step === 'front' || step === 'side' ? (
        <CameraCapture
          key={step}
          view={step}
          detector={detector}
          detectorFailed={detectorFailed}
          onCapture={step === 'front' ? onFront : onSide}
          onBack={() => go(step === 'front' ? 'height' : 'front')}
        />
      ) : null}

      {step === 'processing' ? (
        measureError ? (
          <div className="space-y-4">
            <p
              role="alert"
              className="rounded-lg border-2 border-danger bg-danger-soft p-3 font-semibold text-danger"
            >
              {t(`errors.${measureError}`)}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={retake}>
                {t('retake')}
              </Button>
              <Link
                href="/me/measure/manual"
                className="inline-flex min-h-touch items-center underline"
              >
                {t('manualLink')}
              </Link>
            </div>
          </div>
        ) : (
          <p role="status">{t('processingBody')}</p>
        )
      ) : null}

      {step === 'review' && estimate ? (
        <MeasurementReview estimate={estimate} onRetake={retake} />
      ) : null}
    </div>
  );
}
