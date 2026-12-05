'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { HUB_KINDS } from '@sukatshare/shared';
import { hubsRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { fieldErrorsFrom, type FormState } from '@/lib/form-state';
import { logger } from '@/lib/logger';
import { audit } from '@/server/audit';
import { takeRateLimit } from '@/server/rate-limit';
import { requireRole } from '@/server/session';
import { createStaffAccount } from '@/server/staff-accounts';

const text = (max: number) => z.string().trim().min(1, 'required').max(max, 'tooLong');
const optionalText = (max: number) => z.string().trim().max(max, 'tooLong').default('');
const optionalCoord = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((s) => (s === '' ? null : Number(s)))
    .pipe(z.number('invalid').min(min, 'invalid').max(max, 'invalid').nullable());

const hubSchema = z.object({
  name: text(120),
  kind: z.enum(HUB_KINDS, 'required'),
  address: text(200),
  city: text(80),
  hours: optionalText(120),
  contact: optionalText(120),
  lat: optionalCoord(-90, 90).default(null),
  lng: optionalCoord(-180, 180).default(null),
  active: z
    .literal('on')
    .optional()
    .transform((v) => v === 'on'),
});

const uuidSchema = z.uuid();
const STAFF_CREATIONS_PER_HOUR = 30;

function echo(raw: Record<string, FormDataEntryValue>, keys: readonly string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(raw[k] ?? '')]));
}
const HUB_KEYS = ['name', 'kind', 'address', 'city', 'hours', 'contact', 'lat', 'lng', 'active'];

export async function createHubAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole(['admin'], '/admin/hubs');
  const raw = Object.fromEntries(formData);
  const parsed = hubSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
      values: echo(raw, HUB_KEYS),
    };
  }
  let hub;
  try {
    hub = await hubsRepo.createHub(await getDb(), parsed.data);
  } catch (err) {
    logger.error({ err }, 'hub create failed');
    return { status: 'error', message: 'saveFailed', values: echo(raw, HUB_KEYS) };
  }
  await audit(admin.id, 'hub.create', 'hub', hub.id, { name: hub.name });
  revalidatePath('/admin/hubs');
  redirect(`/admin/hubs/${hub.id}`);
}

export async function updateHubAction(
  hubId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireRole(['admin'], '/admin/hubs');
  if (!uuidSchema.safeParse(hubId).success) return { status: 'error', message: 'notFound' };
  const raw = Object.fromEntries(formData);
  const parsed = hubSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
      values: echo(raw, HUB_KEYS),
    };
  }
  let hub;
  try {
    hub = await hubsRepo.updateHub(await getDb(), hubId, parsed.data);
  } catch (err) {
    logger.error({ err, hubId }, 'hub update failed');
    return { status: 'error', message: 'saveFailed', values: echo(raw, HUB_KEYS) };
  }
  if (!hub) return { status: 'error', message: 'notFound' };
  await audit(admin.id, 'hub.update', 'hub', hub.id, { active: hub.active });
  revalidatePath(`/admin/hubs/${hubId}`);
  return { status: 'success', message: 'saved' };
}

const staffSchema = z.object({
  name: text(120),
  email: z.email('invalidEmail').trim().toLowerCase().max(254, 'tooLong'),
  password: z.string().min(10, 'passwordTooShort').max(128, 'passwordTooLong'),
});

export async function createStaffAction(
  hubId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await requireRole(['admin'], '/admin/hubs');
  const raw = Object.fromEntries(formData);
  const values = echo(raw, ['name', 'email']);
  if (!uuidSchema.safeParse(hubId).success) return { status: 'error', message: 'notFound' };
  const parsed = staffSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const db = await getDb();
  if (!(await hubsRepo.getHub(db, hubId))) return { status: 'error', message: 'notFound' };
  const ok = await takeRateLimit([
    { key: `staff-create:${admin.id}`, rule: { window: 3600, max: STAFF_CREATIONS_PER_HOUR } },
  ]);
  if (!ok) return { status: 'error', message: 'rateLimited', values };
  let userId: string;
  try {
    const res = await createStaffAccount({ ...parsed.data, hubId });
    if (!res.ok) return { status: 'error', fieldErrors: { email: res.error }, values };
    userId = res.userId;
  } catch (err) {
    if ((err as { code?: unknown } | null)?.code === '23505') {
      return { status: 'error', fieldErrors: { email: 'emailTaken' }, values };
    }
    logger.error({ err, hubId }, 'staff creation failed');
    return { status: 'error', message: 'saveFailed', values };
  }
  await audit(admin.id, 'staff.create', 'user', userId, { hubId });
  revalidatePath(`/admin/hubs/${hubId}`);
  return { status: 'success', message: 'staffCreated' };
}

export async function removeStaffAction(hubId: string, userId: string): Promise<void> {
  const admin = await requireRole(['admin'], '/admin/hubs');
  if (!uuidSchema.safeParse(hubId).success || !userId || userId.length > 64) return;
  await hubsRepo.removeStaff(await getDb(), hubId, userId);
  await audit(admin.id, 'staff.remove', 'user', userId, { hubId });
  revalidatePath(`/admin/hubs/${hubId}`);
}
