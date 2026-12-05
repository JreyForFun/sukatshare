'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_LOCALE, LOCALES } from '@sukatshare/shared';
import { LOCALE_COOKIE } from '@/i18n/config';

const localeInput = z.enum(LOCALES).catch(DEFAULT_LOCALE);
const ONE_YEAR_S = 60 * 60 * 24 * 365;

export async function setLocaleAction(formData: FormData): Promise<void> {
  const locale = localeInput.parse(formData.get('locale'));
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: '/',
    sameSite: 'lax',
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    maxAge: ONE_YEAR_S,
  });
  // The whole UI is translated, so every layout must re-render.
  revalidatePath('/', 'layout');
}
