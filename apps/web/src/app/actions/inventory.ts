'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { donationsRepo, itemsRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { fieldErrorsFrom, type FormState } from '@/lib/form-state';
import { logger } from '@/lib/logger';
import { audit } from '@/server/audit';
import { echoItemFields, itemDetailsSchema, parseDims } from '@/server/item-form';
import { processPhoto } from '@/server/photo-processing';
import { hubScopeFor, inScope } from '@/server/scope';
import { takeRateLimit } from '@/server/rate-limit';
import { requireRole } from '@/server/session';
import { getStorage } from '@/server/storage';

const STAFF = ['hub_staff', 'admin'] as const;
/** Photo processing is CPU-heavy: cap item saves per staff member. */
const UPLOAD_LIMIT = { window: 3600, max: 120 };
const optionalUuid = z
  .union([z.uuid('invalid'), z.literal('')])
  .optional()
  .transform((v) => (v ? v : null));

const intakeRefs = z.object({ hubId: z.uuid('required'), donationId: optionalUuid });

/** Stores an optional photo; returns its key, null when none was given, or an error key. */
async function storePhoto(
  entry: FormDataEntryValue | null,
): Promise<string | null | { error: string }> {
  if (!(entry instanceof File) || entry.size === 0) return null;
  try {
    const res = await processPhoto({
      type: entry.type,
      size: entry.size,
      bytes: () => entry.arrayBuffer(),
    });
    if (!res.ok) {
      if (res.cause) logger.warn({ err: res.cause }, 'photo could not be processed');
      return { error: res.error };
    }
    const key = `${randomUUID()}.webp`;
    await getStorage().put(key, res.webp, 'image/webp');
    return key;
  } catch (err) {
    logger.error({ err }, 'photo processing or storage failed');
    return { error: 'saveFailed' };
  }
}

async function discardPhoto(key: string | null): Promise<void> {
  if (!key) return;
  await getStorage()
    .delete(key)
    .catch((err: unknown) => logger.warn({ err }, 'orphan photo cleanup failed'));
}

export async function intakeItemAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole(STAFF, '/hub/intake');
  const raw = Object.fromEntries(formData);
  const values = echoItemFields(raw);
  const refs = intakeRefs.safeParse(raw);
  const details = itemDetailsSchema.safeParse(raw);
  if (!refs.success || !details.success) {
    const issues = [...(refs.error?.issues ?? []), ...(details.error?.issues ?? [])];
    return { status: 'error', fieldErrors: fieldErrorsFrom(issues), values };
  }
  const dims = parseDims(raw, details.data);
  if (!dims.ok) return { status: 'error', fieldErrors: dims.fieldErrors, values };

  const db = await getDb();
  const scope = await hubScopeFor(user);
  const ok = await takeRateLimit([{ key: `upload:user:${user.id}`, rule: UPLOAD_LIMIT }]);
  if (!ok) return { status: 'error', message: 'rateLimited', values };
  if (!inScope(scope, refs.data.hubId))
    return { status: 'error', fieldErrors: { hubId: 'notYourHub' }, values };
  if (refs.data.donationId) {
    const donation = await donationsRepo.getInScope(db, refs.data.donationId, {
      hubIds: [refs.data.hubId],
    });
    if (!donation || donation.status === 'cancelled') {
      return { status: 'error', fieldErrors: { donationId: 'invalid' }, values };
    }
  }

  const photo = await storePhoto(formData.get('photo'));
  if (photo && typeof photo === 'object')
    return { status: 'error', fieldErrors: { photo: photo.error }, values };

  let itemId: string;
  try {
    const item = await itemsRepo.createItem(db, {
      ...details.data,
      hubId: refs.data.hubId,
      donationId: refs.data.donationId,
      measurements: dims.dims,
      photoKey: photo,
      intakeBy: user.id,
    });
    itemId = item.id;
  } catch (err) {
    await discardPhoto(photo);
    logger.error({ err }, 'item intake failed');
    return { status: 'error', message: 'saveFailed', values };
  }
  await audit(user.id, 'item.intake', 'item', itemId, {
    hubId: refs.data.hubId,
    category: details.data.category,
  });
  revalidatePath('/hub/inventory');
  redirect(`/hub/items/${itemId}?created=1`);
}

export async function updateItemAction(
  itemId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole(STAFF, '/hub/inventory');
  const raw = Object.fromEntries(formData);
  const values = echoItemFields(raw);
  if (!z.uuid().safeParse(itemId).success) return { status: 'error', message: 'notFound' };
  const details = itemDetailsSchema.safeParse(raw);
  if (!details.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(details.error.issues), values };
  }
  const dims = parseDims(raw, details.data);
  if (!dims.ok) return { status: 'error', fieldErrors: dims.fieldErrors, values };

  const db = await getDb();
  const scope = await hubScopeFor(user);
  const current = await itemsRepo.getItemInScope(db, itemId, scope);
  if (!current) return { status: 'error', message: 'notFound' };
  // Category is fixed after intake; a crafted form must not change it.
  if (details.data.category !== current.category)
    return { status: 'error', message: 'invalid', values };
  const ok = await takeRateLimit([{ key: `upload:user:${user.id}`, rule: UPLOAD_LIMIT }]);
  if (!ok) return { status: 'error', message: 'rateLimited', values };

  const photo = await storePhoto(formData.get('photo'));
  if (photo && typeof photo === 'object')
    return { status: 'error', fieldErrors: { photo: photo.error }, values };
  let updated;
  try {
    const { category: _fixed, ...patch } = details.data;
    updated = await itemsRepo.updateItemDetails(db, itemId, scope, {
      ...patch,
      measurements: dims.dims,
      ...(photo ? { photoKey: photo } : {}),
    });
  } catch (err) {
    await discardPhoto(photo);
    logger.error({ err, itemId }, 'item update failed');
    return { status: 'error', message: 'saveFailed', values };
  }
  if (!updated) {
    await discardPhoto(photo);
    return { status: 'error', message: 'notEditable', values };
  }
  if (photo) await discardPhoto(current.photoKey);
  await audit(user.id, 'item.update', 'item', itemId, {});
  revalidatePath(`/hub/items/${itemId}`);
  revalidatePath('/hub/inventory');
  return { status: 'success', message: 'saved', values };
}

export async function withdrawItemAction(itemId: string): Promise<void> {
  const user = await requireRole(STAFF, '/hub/inventory');
  if (!z.uuid().safeParse(itemId).success) return;
  const db = await getDb();
  const item = await itemsRepo.withdrawItem(db, itemId, await hubScopeFor(user));
  if (item) await audit(user.id, 'item.withdraw', 'item', itemId, {});
  revalidatePath(`/hub/items/${itemId}`);
  revalidatePath('/hub/inventory');
}
