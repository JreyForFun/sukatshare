/** Polite confirmation after a successful save (announced without stealing focus). */
export function FormStatus({ message }: { message?: string }) {
  return (
    <div role="status" aria-live="polite">
      {message ? (
        <p className="rounded-lg border-2 border-success bg-success-soft p-3 font-semibold text-success">
          {message}
        </p>
      ) : null}
    </div>
  );
}
