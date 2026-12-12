import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';

const STEPS = ['measure', 'match', 'pickup'] as const;

export default async function HomePage() {
  const t = await getTranslations('home');
  return (
    <div className="space-y-16 pb-4">
      <section aria-labelledby="hero-title" className="pt-6 sm:pt-12">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-tape-ink">
          {t('eyebrow')}
        </p>
        <h1
          id="hero-title"
          className="mt-3 max-w-3xl text-[2.6rem] font-semibold leading-[1.04] sm:text-6xl"
        >
          {t.rich('title', {
            fit: (chunks) => (
              <span className="bg-[linear-gradient(transparent_62%,var(--color-tape)_62%,var(--color-tape)_92%,transparent_92%)] italic">
                {chunks}
              </span>
            ),
          })}
        </h1>
        <div aria-hidden="true" className="tape-rule mt-7 max-w-sm -rotate-1" />
        <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">{t('subtitle')}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/sign-up?role=seeker">{t('ctaSeeker')}</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/sign-up?role=donor">{t('ctaDonor')}</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="text-3xl font-semibold">
          {t('howTitle')}
        </h2>
        <ol className="mt-6 grid border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-line">
          {STEPS.map((step, i) => (
            <li
              key={step}
              className="grid grid-cols-[4.75rem_1fr] gap-x-3 border-line py-6 not-last:border-b sm:block sm:border-b-0 sm:px-6 sm:first:pl-0 sm:last:pr-0"
            >
              <span
                aria-hidden="true"
                className="font-display text-5xl font-semibold leading-none tabular-nums text-tape-ink sm:text-6xl"
              >
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="sm:mt-4">
                <h3 className="text-xl font-semibold">
                  <span className="sr-only">{t('stepLabel', { n: i + 1 })}: </span>
                  {t(`steps.${step}.title`)}
                </h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`steps.${step}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Styled like a sewn-in garment care label. */}
      <section
        aria-labelledby="privacy-title"
        className="rounded-md bg-brand p-2 text-on-brand shadow-[0_3px_0_var(--color-brand-strong)]"
      >
        <div className="rounded-sm border-2 border-dashed border-white/50 px-5 py-6 sm:px-8">
          <h2 id="privacy-title" className="text-2xl font-semibold">
            {t('privacyTitle')}
          </h2>
          <p className="mt-2 max-w-2xl leading-relaxed">{t('privacyBody')}</p>
        </div>
      </section>
    </div>
  );
}
