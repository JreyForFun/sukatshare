'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { checkPose, type PoseIssue, type View } from '@sukatshare/measure';
import { Button } from '@/components/ui/button';
import type { Detection, PoseDetector } from '@/lib/measure/detector';
import { createVoice } from '@/lib/measure/voice';

/** Auto-capture counts down this long (announced each second) while the pose stays good. */
const STABLE_MS = 3000;
/** Run detection at most ~10 times per second to save battery. */
const DETECT_INTERVAL_MS = 100;
/** A pose prompt must hold this long before it is shown/spoken (avoids flicker and floods). */
const PROMPT_HOLD_MS = 800;
/** A gap this long between detections (tab hidden, stall) restarts the countdown. */
const STALL_MS = 500;
const MAX_GALLERY_BYTES = 15 * 1024 * 1024;

type Status = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable';
type Prompt = PoseIssue | 'no_person';

interface Props {
  view: View;
  detector: PoseDetector | null;
  detectorFailed: boolean;
  onCapture: (detection: Detection) => void;
  onBack: () => void;
}

/**
 * Live camera with pose checks and voice prompts. Frames are analysed in memory and
 * discarded; nothing is drawn to storage or sent over the network.
 */
export function CameraCapture({ view, detector, detectorFailed, onCapture, onBack }: Props) {
  const t = useTranslations('measure');
  const locale = useLocale() === 'fil' ? 'fil' : 'en';
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const aliveRef = useRef(true);
  const startingRef = useRef(false);
  const lastRunRef = useRef(0);
  const stableSinceRef = useRef<number | null>(null);
  const lastGoodRef = useRef<Detection | null>(null);
  const pendingRef = useRef({ text: '', since: 0 });
  const shownRef = useRef('');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const [noPose, setNoPose] = useState(false);
  const [galleryError, setGalleryError] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [autoOn, setAutoOn] = useState(true);
  const voiceOnRef = useRef(voiceOn);
  const autoOnRef = useRef(autoOn);
  const voiceRef = useRef<ReturnType<typeof createVoice> | null>(null);
  const tickRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    voiceOnRef.current = voiceOn;
    autoOnRef.current = autoOn;
  }, [voiceOn, autoOn]);

  useEffect(() => {
    const voice = createVoice(locale, () => voiceOnRef.current);
    voiceRef.current = voice;
    return () => voice.stop();
  }, [locale]);

  const stop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    voiceRef.current?.stop();
    stableSinceRef.current = null;
    lastGoodRef.current = null;
    shownRef.current = '';
    pendingRef.current = { text: '', since: 0 };
    setStatus((s) => (s === 'denied' || s === 'unavailable' ? s : 'idle'));
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      aliveRef.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [stop]);

  const finish = useCallback(
    (detection: Detection) => {
      stop();
      onCapture(detection);
    },
    [onCapture, stop],
  );

  /** Shows and speaks a prompt once it has held steady (or right away when `immediate`). */
  const announce = useCallback((text: string, now: number, immediate: boolean) => {
    if (pendingRef.current.text !== text) {
      pendingRef.current = { text, since: now };
      if (!immediate) return;
    } else if (!immediate && now - pendingRef.current.since < PROMPT_HOLD_MS) {
      return;
    }
    if (shownRef.current === text) return;
    shownRef.current = text;
    setMessage(text);
    voiceRef.current?.say(text);
  }, []);

  const tick = useCallback(() => {
    rafRef.current = requestAnimationFrame(() => tickRef.current());
    const video = videoRef.current;
    const now = performance.now();
    const since = now - lastRunRef.current;
    if (!video || !detector || video.readyState < 2 || since < DETECT_INTERVAL_MS) return;
    if (since > STALL_MS) stableSinceRef.current = null;
    lastRunRef.current = now;
    let detection: Detection | null;
    try {
      detection = detector.detectVideo(video, now, view);
    } catch {
      stop();
      setStatus('unavailable');
      return;
    }
    const check = detection ? checkPose(view, detection.landmarks, detection.aspect) : null;
    if (!detection || !check?.ok) {
      lastGoodRef.current = null;
      stableSinceRef.current = null;
      const issue: Prompt = check ? (check.issues[0] ?? 'step_back') : 'no_person';
      announce(t(`issues.${issue}`), now, false);
      return;
    }
    lastGoodRef.current = detection;
    setNoPose(false);
    if (!autoOnRef.current) {
      stableSinceRef.current = null;
      announce(t('readyManual'), now, false);
      return;
    }
    stableSinceRef.current ??= now;
    const left = STABLE_MS - (now - stableSinceRef.current);
    if (left <= 0) {
      finish(detection);
      return;
    }
    announce(t('countdown', { seconds: Math.ceil(left / 1000) }), now, true);
  }, [announce, detector, finish, stop, t, view]);

  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);

  const start = async () => {
    if (streamRef.current || startingRef.current || !detector) return;
    startingRef.current = true;
    setStatus('starting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: false,
      });
    } catch (err) {
      startingRef.current = false;
      const denied = err instanceof DOMException && err.name === 'NotAllowedError';
      if (aliveRef.current) setStatus(denied ? 'denied' : 'unavailable');
      return;
    }
    startingRef.current = false;
    const video = videoRef.current;
    if (!aliveRef.current || !video) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    streamRef.current = stream;
    stream.getVideoTracks()[0]?.addEventListener('ended', stop);
    try {
      video.srcObject = stream;
      await video.play();
    } catch {
      stop();
      if (aliveRef.current) setStatus('unavailable');
      return;
    }
    if (!aliveRef.current || streamRef.current !== stream) return;
    setStatus('live');
    rafRef.current = requestAnimationFrame(() => tickRef.current());
  };

  const captureNow = () => {
    const detection = lastGoodRef.current;
    if (detection) finish(detection);
    else setNoPose(true);
  };

  const toggleVoice = (on: boolean) => {
    setVoiceOn(on);
    if (!on) voiceRef.current?.stop();
  };

  const fromGallery = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file || !detector) return;
    setGalleryError(false);
    if (file.size > MAX_GALLERY_BYTES) {
      setGalleryError(true);
      return;
    }
    stop(); // never run live and still-image detection at the same time
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const detection = await detector.detectImage(bitmap, view);
      if (detection) finish(detection);
      else setGalleryError(true);
    } catch {
      setGalleryError(true);
    } finally {
      bitmap?.close();
    }
  };

  const live = status === 'live';
  const cameraProblem =
    status === 'denied'
      ? t('cameraDenied')
      : status === 'unavailable'
        ? t('cameraUnavailable')
        : null;
  const warnClass = 'rounded-lg border-2 border-warn bg-warn-soft p-3 font-semibold';
  return (
    <div className="space-y-4">
      <p>{view === 'front' ? t('cameraIntroFront') : t('cameraIntroSide')}</p>
      {detectorFailed ? (
        <p role="alert" className={warnClass}>
          {t('modelFailed')}
        </p>
      ) : null}
      {cameraProblem ? (
        <p role="alert" className={warnClass}>
          {cameraProblem}
        </p>
      ) : null}
      <div className="relative overflow-hidden rounded-xl bg-ink" hidden={!live}>
        <video
          ref={videoRef}
          aria-label={t('videoLabel')}
          playsInline
          muted
          className="aspect-[3/4] w-full -scale-x-100 object-cover"
        />
      </div>
      <p role="status" aria-live="polite" className="min-h-touch text-lg font-semibold">
        {live ? message : !detector && !detectorFailed ? t('loadingModel') : ''}
      </p>
      {noPose ? (
        <p role="alert" className="font-semibold text-danger">
          {t('noPoseYet')}
        </p>
      ) : null}
      {detectorFailed ? null : (
        <>
          <div className="space-y-1">
            <label className="flex min-h-touch items-center gap-2">
              <input
                type="checkbox"
                checked={voiceOn}
                onChange={(e) => toggleVoice(e.target.checked)}
                aria-describedby={`voice-${view}-hint`}
                className="size-5 accent-brand"
              />
              {t('voiceOn')}
            </label>
            <p id={`voice-${view}-hint`} className="text-sm text-muted">
              {t('voiceHint')}
            </p>
            <label className="flex min-h-touch items-center gap-2">
              <input
                type="checkbox"
                checked={autoOn}
                onChange={(e) => setAutoOn(e.target.checked)}
                className="size-5 accent-brand"
              />
              {t('autoCapture')}
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={live ? stop : start} disabled={!detector}>
              {live ? t('stopCamera') : t('startCamera')}
            </Button>
            {live ? (
              <Button type="button" variant="secondary" onClick={captureNow}>
                {t('capture')}
              </Button>
            ) : null}
          </div>
          <div className="space-y-1">
            <label htmlFor={`gallery-${view}`} className="block font-semibold">
              {t('galleryLabel')}
            </label>
            <p id={`gallery-${view}-hint`} className="text-sm text-muted">
              {t('galleryHint')}
            </p>
            <input
              id={`gallery-${view}`}
              type="file"
              accept="image/*"
              disabled={!detector}
              onChange={fromGallery}
              aria-describedby={`gallery-${view}-hint`}
              className="block min-h-touch w-full py-2"
            />
            {galleryError ? (
              <p role="alert" className="text-sm font-semibold text-danger">
                {t('galleryNoPerson')}
              </p>
            ) : null}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={onBack}>
          {t('back')}
        </Button>
        <Link href="/me/measure/manual" className="inline-flex min-h-touch items-center underline">
          {t('manualLink')}
        </Link>
      </div>
    </div>
  );
}
