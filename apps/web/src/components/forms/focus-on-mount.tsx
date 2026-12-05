'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Wraps a message shown after a redirect (e.g. "Reserved!") and moves focus to it. */
export function FocusOnMount({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className={className}>
      {children}
    </div>
  );
}
