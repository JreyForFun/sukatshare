'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';
import { CATEGORIES, type Category, type ImpactSetting } from '@sukatshare/shared';
import { impactRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import type { FormState } from '@/lib/form-state';
import { logger } from '@/lib/logger';
import { IMPACT_CACHE_TAG } from '@/server/impact';
import { safeAudit } from '@/server/safe-audit';
import { requireRole } from '@/server/session';

/** Bounds match the columns: weight numeric(6,3) > 0, price numeric(10,2) >= 0. */
const MIN_WEIGHT_KG = 0.001;
const MAX_WEIGHT_KG = 10;
const MAX_PRICE_PHP = 100_000;
const DECIMAL = /^\d+(\.\d+)?$/;

const decimal = (min: number, max: number, places: number) =>
  z
    .string()
    .trim()
    .regex(DECIMAL, 'invalid')
    .transform(Number)
    .pipe(z.number().min(min, 'invalid').max(max, 'invalid'))
    .transform((n) => Number(n.toFixed(places)));

const weight = decimal(MIN_WEIGHT_KG, MAX_WEIGHT_KG, 3);
const price = decimal(0, MAX_PRICE_PHP, 2);

type Parsed = { category: Category; setting: ImpactSetting } | { errors: Record<string, string> };

function parseCategory(c: Category, formData: FormData): Parsed {
  const pw = weight.safeParse(String(formData.get(`weight_${c}`) ?? ''));
  const pp = price.safeParse(String(formData.get(`price_${c}`) ?? ''));
  if (pw.success && pp.success) {
    return { category: c, setting: { avgWeightKg: pw.data, avgNewPricePhp: pp.data } };
  }
  return {
    errors: {
      ...(pw.success ? {} : { [`weight_${c}`]: 'invalid' }),
      ...(pp.success ? {} : { [`price_${c}`]: 'invalid' }),
    },
  };
}

export async function saveImpactSettingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireRole(['admin'], '/admin/impact-settings');
  const values = Object.fromEntries(
    CATEGORIES.flatMap((c) => [
      [`weight_${c}`, String(formData.get(`weight_${c}`) ?? '')],
      [`price_${c}`, String(formData.get(`price_${c}`) ?? '')],
    ]),
  );
  const parsed = CATEGORIES.map((c) => parseCategory(c, formData));
  const fieldErrors = Object.assign({}, ...parsed.map((p) => ('errors' in p ? p.errors : {})));
  if (Object.keys(fieldErrors).length) return { status: 'error', fieldErrors, values };

  const settings = Object.fromEntries(
    parsed.flatMap((p) => ('setting' in p ? [[p.category, p.setting]] : [])),
  ) as Record<Category, ImpactSetting>;
  try {
    await impactRepo.saveSettings(await getDb(), settings);
  } catch (err) {
    logger.error({ err }, 'saving impact settings failed');
    return { status: 'error', message: 'saveFailed', values };
  }
  await safeAudit(user.id, 'impact.settings', 'impact_settings', null, { settings });
  updateTag(IMPACT_CACHE_TAG);
  revalidatePath('/admin');
  revalidatePath('/impact');
  return { status: 'success', message: 'saved' };
}
