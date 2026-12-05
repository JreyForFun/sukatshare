'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { donationsRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { fieldErrorsFrom, type FormState } from '@/lib/form-state';
import { logger } from '@/lib/logger';
import { audit } from '@/server/audit';
import { takeRateLimit } from '@/server/rate-limit';
import { hubScopeFor } from '@/server/scope';
import { requireRole } from '@/server/session';

const MAX_EST_ITEMS = 200;
const PLEDGES_PER_DAY = 20;
const DAY_S = 86_400;

const pledgeSchema = z.object({
  hubId: z.uuid('required'),
  description: z.string().trim().min(3, 'required').max(500, 'tooLong'),
  estItems: z.coerce
    .number('invalid')
    .int('invalid')
    .min(1, 'invalid')
    .max(MAX_EST_ITEMS, 'invalid'),
});

export async function pledgeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole(['donor', 'admin'], '/donate');
  const raw = Object.fromEntries(formData);
  const values = {
    hubId: String(raw.hubId ?? ''),
    description: String(raw.description ?? ''),
    estItems: String(raw.estItems ?? ''),
  };
  const parsed = pledgeSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const ok = await takeRateLimit([
    { key: `pledge:user:${user.id}`, rule: { window: DAY_S, max: PLEDGES_PER_DAY } },
  ]);
  if (!ok) return { status: 'error', message: 'rateLimited', values };
  try {
    const d = await donationsRepo.createPledge(await getDb(), { ...parsed.data, donorId: user.id });
    await audit(user.id, 'donation.pledge', 'donation', d.id, { hubId: d.hubId });
  } catch (err) {
    if (err instanceof donationsRepo.InactiveHubError) {
      return { status: 'error', fieldErrors: { hubId: 'invalid' }, values };
    }
    logger.error({ err }, 'pledge failed');
    return { status: 'error', message: 'saveFailed', values };
  }
  revalidatePath('/donate');
  return { status: 'success', message: 'pledged' };
}

export async function cancelPledgeAction(donationId: string): Promise<void> {
  const user = await requireRole(['donor', 'admin'], '/donate');
  if (!z.uuid().safeParse(donationId).success) return;
  const d = await donationsRepo.cancelPledge(await getDb(), donationId, user.id);
  if (d) await audit(user.id, 'donation.cancel', 'donation', d.id, {});
  revalidatePath('/donate');
}

export async function markDonationReceivedAction(donationId: string): Promise<void> {
  const user = await requireRole(['hub_staff', 'admin'], '/hub/donations');
  if (!z.uuid().safeParse(donationId).success) return;
  const db = await getDb();
  const d = await donationsRepo.markReceived(db, donationId, await hubScopeFor(user));
  if (d) await audit(user.id, 'donation.received', 'donation', d.id, { hubId: d.hubId });
  revalidatePath('/hub/donations');
}
