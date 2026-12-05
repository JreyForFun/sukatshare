import type { PoseIssue } from '@sukatshare/measure';

const REPEAT_MS = 4000;
const LANG = { en: 'en-US', fil: 'fil-PH' } as const;

/**
 * Speaks short pose instructions with the browser's SpeechSynthesis (on-device; no audio
 * is recorded). Repeats the same prompt at most every 4 s.
 */
export function createVoice(locale: 'en' | 'fil', enabled: () => boolean) {
  let last = '';
  let lastAt = 0;
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  return {
    say(text: string) {
      if (!synth || !enabled()) return;
      const now = Date.now();
      if (text === last && now - lastAt < REPEAT_MS) return;
      last = text;
      lastAt = now;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LANG[locale];
      u.rate = 0.95;
      synth.speak(u);
    },
    stop() {
      synth?.cancel();
    },
  };
}

export type { PoseIssue };
