import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { SignUpForm } from '@/components/auth/sign-up-form';
import { getSession } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('auth'))('signUpTitle') };
}

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await getSession()) redirect('/me');
  const t = await getTranslations('auth');
  const { role } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-bold">{t('signUpTitle')}</h1>
      <SignUpForm defaultRole={role === 'donor' ? 'donor' : 'seeker'} />
      <p>
        {t('haveAccount')}{' '}
        <Link href="/sign-in" className="inline-flex min-h-touch items-center">
          {t('signInLink')}
        </Link>
      </p>
    </div>
  );
}
