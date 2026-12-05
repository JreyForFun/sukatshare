import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default async function HomePage() {
  const t = await getTranslations('home');
  const steps = ['measure', 'match', 'pickup'] as const;
  return (
    <div className="space-y-10">
      <section aria-labelledby="hero-title" className="space-y-4 pt-4">
        <h1 id="hero-title" className="text-3xl font-bold leading-tight sm:text-4xl">
          {t('title')}
        </h1>
        <p className="max-w-2xl text-lg text-muted">{t('subtitle')}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/sign-up?role=seeker">{t('ctaSeeker')}</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/sign-up?role=donor">{t('ctaDonor')}</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="how-title" className="space-y-4">
        <h2 id="how-title" className="text-2xl font-bold">
          {t('howTitle')}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step}>
              <Card className="h-full">
                <p className="text-sm font-semibold text-brand">{t('stepLabel', { n: i + 1 })}</p>
                <h3 className="mt-1 text-lg font-bold">{t(`steps.${step}.title`)}</h3>
                <p className="mt-2 text-muted">{t(`steps.${step}.body`)}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="privacy-title">
        <Card className="bg-brand-soft border-brand">
          <h2 id="privacy-title" className="text-xl font-bold">
            {t('privacyTitle')}
          </h2>
          <p className="mt-2">{t('privacyBody')}</p>
        </Card>
      </section>
    </div>
  );
}
