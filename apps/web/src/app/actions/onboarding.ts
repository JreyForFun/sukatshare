'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AGE_BANDS, CONSENT_VERSION, PURPOSES, isMinorAgeBand } from '@sukatshare/shared';
import { seekersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { fieldErrorsFrom, type FormState } from '@/lib/form-state';
import { audit } from '@/server/audit';
import { requireRole } from '@/server/session';

const optionalCheck = z.literal('on').optional();

const onboardingSchema = z
  .object({
    ageBand: z.enum(AGE_BANDS, 'required'),
    purpose: z.enum(PURPOSES, 'required'),
    privacyConsent: optionalCheck,
    measurementConsent: optionalCheck,
    guardianName: z.string().trim().max(120, 'tooLong').optional(),
    guardianContact: z.string().trim().max(120, 'tooLong').optional(),
    guardianConsent: optionalCheck,
  })
  // Consents are checked here (not in the object) so every missing field is reported in one pass.
  .superRefine((v, ctx) => {
    for (const key of ['privacyConsent', 'measurementConsent'] as const) {
      if (!v[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'consentRequired' });
    }
    if (!isMinorAgeBand(v.ageBand)) return;
    if (!v.guardianName)
      ctx.addIssue({ code: 'custom', path: ['guardianName'], message: 'required' });
    if (!v.guardianContact) {
      ctx.addIssue({ code: 'custom', path: ['guardianContact'], message: 'required' });
    }
    if (!v.guardianConsent) {
      ctx.addIssue({
        code: 'custom',
        path: ['guardianConsent'],
        message: 'guardianConsentRequired',
      });
    }
  });

export async function onboardingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole(['seeker'], '/onboarding');
  if (await seekersRepo.getProfile(await getDb(), user.id)) redirect('/me');
  const raw = Object.fromEntries(formData);
  const values = {
    ageBand: String(raw.ageBand ?? ''),
    purpose: String(raw.purpose ?? ''),
    guardianName: String(raw.guardianName ?? ''),
    guardianContact: String(raw.guardianContact ?? ''),
    privacyConsent: String(raw.privacyConsent ?? ''),
    measurementConsent: String(raw.measurementConsent ?? ''),
    guardianConsent: String(raw.guardianConsent ?? ''),
  };
  const parsed = onboardingSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const v = parsed.data;
  const minor = isMinorAgeBand(v.ageBand);
  // superRefine guarantees both for minors; re-check so the types prove it.
  if (minor && (!v.guardianName || !v.guardianContact)) {
    return { status: 'error', message: 'fixBelow', values };
  }
  await seekersRepo.completeOnboarding(await getDb(), user.id, {
    ageBand: v.ageBand,
    purpose: v.purpose,
    consentVersion: CONSENT_VERSION,
    ...(minor && v.guardianName && v.guardianContact
      ? { guardian: { name: v.guardianName, contact: v.guardianContact } }
      : {}),
  });
  await audit(user.id, 'seeker.onboarding', 'user', user.id, { minor: isMinorAgeBand(v.ageBand) });
  redirect('/me');
}
