'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { z } from 'zod';
import { privacyRepo, usersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { fieldErrorsFrom, type FormState } from '@/lib/form-state';
import { safeNextPath } from '@/lib/safe-redirect';
import { audit } from '@/server/audit';
import { getAuth } from '@/server/auth';
import { clientIp } from '@/server/client-ip';
import { authEnv } from '@/server/env';
import { takeRateLimit } from '@/server/rate-limit';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('invalidEmail'));
const password = z.string().min(10, 'passwordTooShort').max(128, 'passwordTooLong');

const signUpSchema = z.object({
  name: z.string().trim().min(1, 'required').max(80, 'tooLong'),
  email,
  password,
  role: z.enum(['seeker', 'donor'], 'chooseRole'),
});

const signInSchema = z.object({
  email,
  password: z.string().min(1, 'required').max(128, 'passwordTooLong'),
  next: z.string().optional(),
});

const HOUR_S = 3600;
const MINUTE_S = 60;

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData);
  const values = {
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    role: String(raw.role ?? ''),
  };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const { name, role } = parsed.data;
  const ip = await clientIp();
  const ok = await takeRateLimit([
    { key: `signup:ip:${ip}`, rule: { window: HOUR_S, max: authEnv().AUTH_SIGNUP_MAX } },
  ]);
  if (!ok) return { status: 'error', message: 'rateLimited', values };

  let userId: string;
  try {
    const auth = await getAuth();
    const res = await auth.api.signUpEmail({
      body: { name, email: parsed.data.email, password: parsed.data.password },
      headers: await headers(),
    });
    userId = res.user.id;
  } catch (err) {
    if (err instanceof APIError) {
      const taken = err.body?.code === 'USER_ALREADY_EXISTS';
      if (!taken) logger.warn({ status: err.status, code: err.body?.code }, 'sign-up rejected');
      return { status: 'error', message: taken ? 'emailTaken' : 'signUpFailed', values };
    }
    logger.error({ err }, 'sign-up failed');
    return { status: 'error', message: 'signUpFailed', values };
  }
  if (role === 'donor' && !(await assignDonorRole(userId))) {
    return { status: 'error', message: 'roleFailed', values };
  }
  await audit(userId, 'user.signup', 'user', userId, { role });
  redirect(role === 'seeker' ? '/onboarding' : '/me');
}

const ROLE_ATTEMPTS = 2;

/**
 * Better Auth creates every account as a seeker; donors are switched right after. If that
 * keeps failing, the half-made account is removed (its session cascades) so the person can
 * simply sign up again instead of being stuck as a seeker with "email taken".
 */
async function assignDonorRole(userId: string): Promise<boolean> {
  const db = await getDb();
  for (let attempt = 1; attempt <= ROLE_ATTEMPTS; attempt++) {
    try {
      await usersRepo.setRole(db, userId, 'donor');
      return true;
    } catch (err) {
      logger.error({ err, userId, attempt }, 'donor role assignment failed');
    }
  }
  try {
    await privacyRepo.deleteUserAccount(db, userId);
    logger.warn({ userId }, 'removed half-created donor account');
  } catch (err) {
    logger.error({ err, userId }, 'could not remove half-created donor account');
  }
  return false;
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData);
  const values = { email: String(raw.email ?? ''), next: String(raw.next ?? '') };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const ip = await clientIp();
  const max = authEnv().AUTH_SIGNIN_MAX;
  const ok = await takeRateLimit([
    // Tight per email+IP; a looser per-email cap stops distributed guessing without letting
    // one stranger lock a named person out with a handful of bad attempts.
    { key: `signin:email-ip:${parsed.data.email}:${ip}`, rule: { window: MINUTE_S, max } },
    { key: `signin:email:${parsed.data.email}`, rule: { window: MINUTE_S, max: max * 4 } },
    { key: `signin:ip:${ip}`, rule: { window: MINUTE_S, max: max * 4 } },
  ]);
  if (!ok) return { status: 'error', message: 'rateLimited', values };

  try {
    const auth = await getAuth();
    await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password },
      headers: await headers(),
    });
  } catch (err) {
    if (!(err instanceof APIError)) logger.error({ err }, 'sign-in failed');
    else if (err.statusCode >= 500) logger.error({ status: err.status }, 'sign-in server error');
    // Same message for unknown email and wrong password (no account enumeration).
    return { status: 'error', message: 'invalidCredentials', values };
  }
  redirect(safeNextPath(parsed.data.next));
}

export async function signOutAction(): Promise<void> {
  try {
    const auth = await getAuth();
    await auth.api.signOut({ headers: await headers() });
  } catch (err) {
    logger.warn({ err }, 'sign-out failed');
  }
  redirect('/');
}
