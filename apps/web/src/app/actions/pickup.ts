'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Category } from '@sukatshare/shared';
import { reservationsRepo, type HubScope } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import type { FormState } from '@/lib/form-state';
import { logger } from '@/lib/logger';
import { normalizeCode, pickupCodeHash, sameHash } from '@/server/pickup-code';
import { rateLimitExhausted, takeRateLimit } from '@/server/rate-limit';
import { safeAudit } from '@/server/safe-audit';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

/** All lookups per staff member (typos included). */
const LOOKUP_RULE = { window: 600, max: 60 } as const;
/** Codes that matched nothing: caps guessing at ~20 per hour per staff account. */
const MISS_RULE = { window: 3600, max: 20 } as const;
const MAX_CODE_INPUT = 32;

export interface PickupCandidateView {
  id: string;
  seekerName: string | null;
  category: Category;
  sizeLabel: string;
  hubName: string;
  expiresAt: string;
}

export interface PickupState extends FormState {
  readonly code?: string;
  readonly candidates?: readonly PickupCandidateView[];
}

const intentSchema = z.enum(['lookup', 'collect']);

async function findByCode(code: string, scope: HubScope) {
  const hash = pickupCodeHash(code);
  const found = await reservationsRepo.findForPickup(await getDb(), hash, scope);
  // Defensive: the SQL equality already matched; compare again in constant time.
  return found.filter((c) => sameHash(c.pickupCodeHash, hash));
}

/** Looks up a pickup code in the staff member's hubs, or hands the item over. */
export async function pickupAction(_prev: PickupState, formData: FormData): Promise<PickupState> {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/pickup');
  const typed = String(formData.get('code') ?? '').slice(0, MAX_CODE_INPUT);
  const values = { code: typed };
  const intent = intentSchema.safeParse(formData.get('intent'));
  if (!intent.success) return { status: 'error', message: 'invalid', values };
  const code = normalizeCode(typed);
  if (!code) return { status: 'error', fieldErrors: { code: 'pickupCodeFormat' }, values };
  const missKey = `pickup-miss:user:${user.id}`;
  try {
    const scope = await hubScopeFor(user);
    // Staff without a hub can never match; say so instead of burning the miss budget.
    if (scope !== 'all' && scope.hubIds.length === 0) {
      return { status: 'error', message: 'noHubAssigned', values };
    }
    if (await rateLimitExhausted(missKey, MISS_RULE)) {
      return { status: 'error', message: 'rateLimited', values };
    }
    const ok = await takeRateLimit([{ key: `pickup:user:${user.id}`, rule: LOOKUP_RULE }]);
    if (!ok) return { status: 'error', message: 'rateLimited', values };
    const found = await findByCode(code, scope);
    if (!found.length) {
      await takeRateLimit([{ key: missKey, rule: MISS_RULE }]);
      await safeAudit(user.id, 'pickup.lookup_miss', 'reservation', 'unknown', {});
      return { status: 'error', message: 'pickupNotFound', values };
    }
    if (intent.data === 'lookup') {
      await safeAudit(user.id, 'pickup.lookup', 'reservation', found[0]?.id ?? 'unknown', {});
      return {
        status: 'idle',
        code,
        values: { code },
        candidates: found.map((c) => ({
          id: c.id,
          seekerName: c.seekerName,
          category: c.category,
          sizeLabel: c.sizeLabel,
          hubName: c.hubName,
          expiresAt: c.expiresAt.toISOString(),
        })),
      };
    }
    // collect: only a reservation this code matches (never by id alone).
    const reservationId = String(formData.get('reservationId') ?? '');
    if (!found.some((c) => c.id === reservationId)) {
      return { status: 'error', message: 'pickupNotFound', values };
    }
    const done = await reservationsRepo.collect(await getDb(), reservationId, user.id, scope);
    if (!done) return { status: 'error', message: 'pickupNotFound', values };
    await safeAudit(user.id, 'reservation.collect', 'reservation', done.id, {});
  } catch (err) {
    logger.error({ err }, 'pickup failed');
    return { status: 'error', message: 'saveFailed', values };
  }
  revalidatePath('/hub/pickup');
  return { status: 'success', message: 'handedOver' };
}

/** Ends a hold that ran out without a pickup; the seeker is notified. */
export async function noShowAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/pickup');
  const reservationId = String(formData.get('reservationId') ?? '');
  if (!z.uuid().safeParse(reservationId).success) return { status: 'error', message: 'notFound' };
  try {
    const db = await getDb();
    const r = await reservationsRepo.markNoShow(db, reservationId, await hubScopeFor(user));
    if (!r) return { status: 'error', message: 'notFound' };
  } catch (err) {
    logger.error({ err }, 'no-show failed');
    return { status: 'error', message: 'saveFailed' };
  }
  await safeAudit(user.id, 'reservation.no_show', 'reservation', reservationId, {});
  revalidatePath('/hub/pickup');
  return { status: 'success', message: 'noShowMarked' };
}
