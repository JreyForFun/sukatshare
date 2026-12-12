import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next, Fraunces } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  return {
    title: { default: 'SukatShare', template: '%s · SukatShare' },
    description: t('description'),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fbf7ef',
};

// Downloaded at build time and served from our own origin (no third-party requests).
// Fraunces: a soft, tailor's-label serif for headings. Atkinson Hyperlegible Next: a body
// face designed by the Braille Institute for low-vision readers.
const display = Fraunces({
  subsets: ['latin'],
  axes: ['opsz', 'SOFT'],
  variable: '--ff-fraunces',
  display: 'swap',
});
const body = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  variable: '--ff-atkinson',
  adjustFontFallback: false, // no metrics for this family yet; avoids a build warning
  display: 'swap',
});

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations('layout');
  return (
    <html lang={locale} className={`${display.variable} ${body.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:shadow-lg"
        >
          {t('skipToContent')}
        </a>
        <NextIntlClientProvider>
          <SiteHeader />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
            {children}
          </main>
          <footer className="bg-surface-muted">
            <div aria-hidden="true" className="tape-rule rounded-none" />
            <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-muted">
              <p>{t('footerPrivacy')}</p>
            </div>
          </footer>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
