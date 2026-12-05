import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { OnboardingForm } from '@/components/seeker/onboarding-form';
import { redirect } from 'next/navigation';
import { seekersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('onboarding'))('title') };
}

export default async function OnboardingPage() {
  const user = await requireRole(['seeker'], '/onboarding');
  // Onboarding runs once; changing age band or guardian details later goes through a hub.
  if (await seekersRepo.getProfile(await getDb(), user.id)) redirect('/me');
  const t = await getTranslations('onboarding');
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="text-muted">{t('intro')}</p>
      </div>
      <OnboardingForm />
    </div>
  );
}
