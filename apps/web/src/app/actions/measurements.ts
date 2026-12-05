'use server';

import { revalidatePath } from 'next/cache';
import { measurementPayloadSchema } from '@sukatshare/shared';
import { measurementsRepo, seekersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { methodOf } from '@/lib/measure/method';
import { audit } from '@/server/audit';
import { encryptMeasurements } from '@/server/measurement-crypto';
import { takeRateLimit } from '@/server/rate-limit';
import { requireRole } from '@/server/session';

const SAVES_PER_DAY = 30;

export type SaveMeasurementsResult =
  | { ok: true }
  | { ok: false; error: 'invalid' | 'rateLimited' | 'saveFailed' | 'onboardingRequired' };

/**
 * Validates and stores a seeker's measurements, encrypted with AES-256-GCM bound to the
 * user id. Only numbers arrive here: images never leave the device.
 */
export async function saveMeasurementsAction(input: unknown): Promise<SaveMeasurementsResult> {
  const user = await requireRole(['seeker'], '/me/measure');
  const parsed = measurementPayloadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  try {
    // Consent (and guardian consent for minors) lives on the onboarding profile.
    if (!(await seekersRepo.getProfile(await getDb(), user.id))) {
      return { ok: false, error: 'onboardingRequired' };
    }
    const ok = await takeRateLimit([
      { key: `measure:user:${user.id}`, rule: { window: 86_400, max: SAVES_PER_DAY } },
    ]);
    if (!ok) return { ok: false, error: 'rateLimited' };
  } catch (err) {
    logger.error({ err }, 'measurement pre-checks failed');
    return { ok: false, error: 'saveFailed' };
  }
  // No calibration exists yet, so stored sets are never marked calibrated.
  const payload = { ...parsed.data, calibrated: false };
  const method = methodOf(payload);
  try {
    const sealed = encryptMeasurements(user.id, payload);
    await measurementsRepo.saveSet(await getDb(), {
      userId: user.id,
      method,
      calibrated: false,
      ...sealed,
    });
  } catch (err) {
    logger.error({ err }, 'saving measurements failed');
    return { ok: false, error: 'saveFailed' };
  }
  try {
    await audit(user.id, 'measurements.save', 'user', user.id, { method });
  } catch (err) {
    logger.error({ err }, 'auditing a measurement save failed');
  }
  revalidatePath('/me/measurements');
  return { ok: true };
}
