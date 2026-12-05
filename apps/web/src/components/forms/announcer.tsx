'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface Announcement {
  message: string;
  focusId?: string;
  /** Changes on every call so a repeated message is announced again. */
  seq: number;
}

const AnnounceContext = createContext<(message: string, focusId?: string) => void>(() => undefined);

/**
 * Persistent polite status region for actions whose control disappears afterwards
 * (cancel, no-show, feedback). When focus must move (the control is gone), it moves to the
 * message itself, so a screen reader reads the result instead of a polite update being
 * cut off by the focus change. `focusId` is the fallback if the message is not rendered.
 */
export function Announcer({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Announcement | null>(null);
  const announce = useCallback((message: string, focusId?: string) => {
    setCurrent((prev) => ({ message, focusId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);
  const messageRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!current?.focusId) return;
    const target = messageRef.current ?? document.getElementById(current.focusId);
    target?.focus();
  }, [current]);
  return (
    <AnnounceContext.Provider value={announce}>
      <div role="status" aria-live="polite">
        {current ? (
          <p
            key={current.seq}
            ref={messageRef}
            tabIndex={-1}
            className="rounded-lg border-2 border-success bg-success-soft p-3 font-semibold text-success"
          >
            {current.message}
          </p>
        ) : null}
      </div>
      {children}
    </AnnounceContext.Provider>
  );
}

export const useAnnounce = () => useContext(AnnounceContext);
