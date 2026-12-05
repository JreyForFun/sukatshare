'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

interface Announcement {
  message: string;
  focusId?: string;
  /** Changes on every call so a repeated message is announced again. */
  seq: number;
}

const AnnounceContext = createContext<(message: string, focusId?: string) => void>(() => undefined);

/**
 * Persistent polite status region for actions whose control disappears afterwards
 * (cancel, no-show, feedback). Optionally moves focus to a stable element by id.
 */
export function Announcer({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Announcement | null>(null);
  const announce = useCallback((message: string, focusId?: string) => {
    setCurrent((prev) => ({ message, focusId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);
  useEffect(() => {
    if (current?.focusId) document.getElementById(current.focusId)?.focus();
  }, [current]);
  return (
    <AnnounceContext.Provider value={announce}>
      <div role="status" aria-live="polite">
        {current ? (
          <p
            key={current.seq}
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
