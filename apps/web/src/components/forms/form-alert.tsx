'use client';

import { useEffect, useRef } from 'react';

/**
 * Error summary that takes focus when it appears, so screen readers announce it.
 * `state` is the action result object: a new object on every submit, so a repeated
 * identical message still re-focuses.
 */
export function FormAlert({ message, state }: { message?: string; state?: object }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message, state]);
  if (!message) return null;
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="rounded-lg border-2 border-danger bg-danger-soft p-3 font-semibold text-danger"
    >
      {message}
    </div>
  );
}
