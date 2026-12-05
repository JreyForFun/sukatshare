'use client';

/**
 * Last-resort page when the root layout itself fails. The layout (and with it the
 * translations) is gone, so the text is shown in both English and Filipino.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: '2rem 1rem' }}>
        <main style={{ maxWidth: '36rem', margin: '0 auto', lineHeight: 1.5 }}>
          <h1>Something went wrong</h1>
          <p>Please try again. If it keeps happening, come back later.</p>
          <div lang="fil">
            <h2>May nagkaproblema</h2>
            <p>Pakisubukang muli. Kung paulit-ulit, bumalik mamaya.</p>
          </div>
          {error.digest ? <p>Reference: {error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            style={{ minHeight: 44, padding: '0 1.25rem', fontSize: '1rem', fontWeight: 700 }}
          >
            Try again / Subukang muli
          </button>
        </main>
      </body>
    </html>
  );
}
