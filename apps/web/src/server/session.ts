import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { ROLES, type Locale, type Role } from '@sukatshare/shared';
import { resolveLocale } from '@/i18n/config';
import { getAuth } from './auth';

export interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: Role;
  readonly locale: Locale;
}

const toRole = (v: unknown): Role =>
  (ROLES as readonly string[]).includes(v as string) ? (v as Role) : 'seeker';

/** Current signed-in user (fresh from the DB on every request), or null. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const auth = await getAuth();
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  const u = s.user as typeof s.user & { role?: unknown; locale?: unknown };
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: toRole(u.role),
    locale: resolveLocale(u.locale),
  };
});

/** Page/action guard: redirects to sign-in when signed out. */
export async function requireUser(nextPath = '/me'): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Page/action guard: redirects to /forbidden when the role is not allowed. */
export async function requireRole(roles: readonly Role[], nextPath = '/me'): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!roles.includes(user.role)) redirect('/forbidden');
  return user;
}

/** Route-handler guard: returns the user, or a 401/403 JSON response. */
export async function authorizeRequest(
  roles: readonly Role[] = ROLES,
): Promise<{ user: SessionUser } | { response: NextResponse }> {
  const user = await getSession();
  if (!user) return { response: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) };
  if (!roles.includes(user.role)) {
    return { response: NextResponse.json({ error: 'forbidden' }, { status: 403 }) };
  }
  return { user };
}
