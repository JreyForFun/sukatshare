'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  FEEDBACK_RESULTS,
  MAX_ACTIVE_RESERVATIONS,
  RESERVATION_HOLD_HOURS,
} from '@sukatshare/shared';
import { reservationsRepo, seekersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import type { FormState } from '@/lib/form-state';
import { logger } from '@/lib/logger';
import { pickupCodeFor, pickupCodeHash } from '@/server/pickup-code';
import { takeRateLimit } from '@/server/rate-limit';
import { safeAudit } from '@/server/safe-audit';
import { requireRole } from '@/server/session';

const DAY_S = 86_400;
const RESERVES_PER_DAY = 20;
const CANCELS_PER_DAY = 20;
const FEEDBACK_PER_DAY = 30;
const MAX_COMMENT = 500;

const uuid = z.uuid();

function revalidateSeeker(): void {
  revalidatePath('/me/matches');
  revalidatePath('/me/reservations');
}

/** Places a 72-hour hold. Requires a completed seeker profile (consent recorded at onboarding). */
export async function reserveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = String(formData.get('itemId') ?? '');
  const itemId = uuid.safeParse(raw).success ? raw : null;
  const user = await requireRole(['seeker'], itemId ? `/me/matches/${itemId}` : '/me/matches');
  if (!itemId) return { status: 'error', message: 'notFound' };
  let id: string;
  try {
    const db = await getDb();
    if (!(await seekersRepo.getProfile(db, user.id))) {
      return { status: 'error', message: 'onboardingRequired' };
    }
    const ok = await takeRateLimit([
      { key: `reserve:user:${user.id}`, rule: { window: DAY_S, max: RESERVES_PER_DAY } },
    ]);
    if (!ok) return { status: 'error', message: 'rateLimited' };
    id = randomUUID();
    const result = await reservationsRepo.reserve(db, {
      id,
      itemId,
      seekerId: user.id,
      pickupCodeHash: pickupCodeHash(pickupCodeFor(id)),
      holdHours: RESERVATION_HOLD_HOURS,
      maxActive: MAX_ACTIVE_RESERVATIONS,
    });
    if (!result.ok) {
      return {
        status: 'error',
        message: result.error === 'limit' ? 'reserveLimit' : 'unavailable',
      };
    }
  } catch (err) {
    logger.error({ err }, 'reserve failed');
    return { status: 'error', message: 'saveFailed' };
  }
  await safeAudit(user.id, 'reservation.create', 'reservation', id, { itemId });
  revalidateSeeker();
  redirect(`/me/reservations?reserved=${id}`);
}

export async function cancelReservationAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole(['seeker'], '/me/reservations');
  const reservationId = String(formData.get('reservationId') ?? '');
  if (!uuid.safeParse(reservationId).success) return { status: 'error', message: 'notFound' };
  try {
    const ok = await takeRateLimit([
      { key: `cancel:user:${user.id}`, rule: { window: DAY_S, max: CANCELS_PER_DAY } },
    ]);
    if (!ok) return { status: 'error', message: 'rateLimited' };
    const r = await reservationsRepo.cancel(await getDb(), reservationId, user.id);
    if (!r) return { status: 'error', message: 'notFound' };
  } catch (err) {
    logger.error({ err }, 'cancel reservation failed');
    return { status: 'error', message: 'saveFailed' };
  }
  await safeAudit(user.id, 'reservation.cancel', 'reservation', reservationId, {});
  revalidateSeeker();
  return { status: 'success', message: 'reservationCancelled' };
}

const feedbackSchema = z.object({
  reservationId: z.uuid(),
  result: z.enum(FEEDBACK_RESULTS, 'required'),
  comment: z
    .string()
    .trim()
    .max(MAX_COMMENT, 'tooLong')
    .transform((s) => s || null),
});

export async function feedbackAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole(['seeker'], '/me/reservations');
  const parsed = feedbackSchema.safeParse({
    reservationId: formData.get('reservationId'),
    result: formData.get('result') ?? undefined,
    comment: formData.get('comment') ?? '',
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue?.path[0] ?? '');
    if (field === 'result') return { status: 'error', fieldErrors: { result: 'required' } };
    if (field === 'comment') return { status: 'error', fieldErrors: { comment: 'tooLong' } };
    return { status: 'error', message: 'invalid' };
  }
  const { reservationId, result, comment } = parsed.data;
  try {
    const ok = await takeRateLimit([
      { key: `feedback:user:${user.id}`, rule: { window: DAY_S, max: FEEDBACK_PER_DAY } },
    ]);
    if (!ok) return { status: 'error', message: 'rateLimited' };
    const saved = await reservationsRepo.submitFeedback(await getDb(), reservationId, user.id, {
      result,
      comment,
    });
    if (!saved) return { status: 'error', message: 'notFound' };
  } catch (err) {
    logger.error({ err }, 'feedback failed');
    return { status: 'error', message: 'saveFailed' };
  }
  await safeAudit(user.id, 'reservation.feedback', 'reservation', reservationId, { result });
  revalidatePath('/me/reservations');
  return { status: 'success', message: 'feedbackThanks' };
}
