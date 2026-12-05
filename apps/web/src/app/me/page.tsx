import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { Role } from '@sukatshare/shared';
import { seekersRepo } from '@sukatshare/db';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { requireUser } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('title') };
}

const LINKS: Record<Role, readonly { href: string; key: string }[]> = {
  seeker: [
    { href: '/me/measure', key: 'measure' },
    { href: '/me/measurements', key: 'measurements' },
    { href: '/me/matches', key: 'matches' },
    { href: '/me/reservations', key: 'reservations' },
  ],
  donor: [{ href: '/donate', key: 'donate' }],
  hub_staff: [{ href: '/hub', key: 'hub' }],
  admin: [
    { href: '/admin', key: 'admin' },
    { href: '/hub', key: 'hub' },
  ],
};

export default async function MePage() {
  const user = await requireUser('/me');
  if (user.role === 'seeker' && !(await seekersRepo.getProfile(await getDb(), user.id))) {
    redirect('/onboarding');
  }
  const t = await getTranslations('me');
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('greeting', { name: user.name })}</h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {[...LINKS[user.role], { href: '/privacy', key: 'privacy' }].map((l) => (
          <li key={l.href}>
            <Card className="relative h-full">
              <Link
                href={l.href}
                className="text-lg font-bold after:absolute after:inset-0 after:rounded-lg"
              >
                {t(`links.${l.key}.title`)}
              </Link>
              <p className="mt-1 text-muted">{t(`links.${l.key}.body`)}</p>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
