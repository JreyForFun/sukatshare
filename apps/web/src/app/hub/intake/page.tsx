import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { IntakeWizard } from '@/components/hub/intake-wizard';
import { intakeOptions } from '@/server/hub-options';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('intake'))('title') };
}

export default async function IntakePage() {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/intake');
  const options = await intakeOptions(await hubScopeFor(user));
  const t = await getTranslations('intake');
  const th = await getTranslations('hubHome');
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/hub/inventory" className="inline-flex min-h-touch items-center gap-1">
        <span aria-hidden="true">←</span> {(await getTranslations('item'))('back')}
      </Link>
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {options.hubs.length === 0 ? <p>{th('noHub')}</p> : <IntakeWizard {...options} />}
    </div>
  );
}
