import { z } from 'zod';
import {
  AUDIENCES,
  CATEGORIES,
  CONDITIONS,
  GARMENT_DIMS,
  SLEEVES,
  STYLES,
  categoryGroup,
  parseGarmentMeasurements,
  garmentDimsFor,
  type GarmentDims,
} from '@sukatshare/shared';

/** Item details shared by intake and edit. Dimensions arrive as `dim_<name>` fields. */
export const itemDetailsSchema = z
  .object({
    category: z.enum(CATEGORIES, 'required'),
    audience: z.enum(AUDIENCES, 'required'),
    sleeve: z.enum(SLEEVES, 'required'),
    condition: z.enum(CONDITIONS, 'required'),
    style: z.enum(STYLES, 'required').default('any'),
    sizeLabel: z.string().trim().min(1, 'required').max(20, 'tooLong'),
    schoolName: z
      .string()
      .trim()
      .max(120, 'tooLong')
      .optional()
      .transform((s) => (s ? s : null)),
    notes: z
      .string()
      .trim()
      .max(500, 'tooLong')
      .optional()
      .transform((s) => (s ? s : null)),
  })
  // Bottoms have no sleeves, whatever the form sent.
  .transform((d) =>
    categoryGroup(d.category) === 'bottom' ? { ...d, sleeve: 'none' as const } : d,
  );
export type ItemDetails = z.infer<typeof itemDetailsSchema>;

export const ITEM_FIELD_KEYS = [
  'hubId',
  'donationId',
  'category',
  'audience',
  'sleeve',
  'condition',
  'style',
  'sizeLabel',
  'schoolName',
  'notes',
  ...GARMENT_DIMS.map((d) => `dim_${d}`),
] as const;

export type DimsResult =
  { ok: true; dims: GarmentDims } | { ok: false; fieldErrors: Record<string, string> };

/** Reads the category's `dim_*` fields as cm numbers and validates them with the shared schema. */
export function parseDims(
  raw: Record<string, FormDataEntryValue>,
  details: Pick<ItemDetails, 'category' | 'sleeve'>,
): DimsResult {
  const dims: Record<string, number> = {};
  const fieldErrors: Record<string, string> = {};
  for (const d of garmentDimsFor(details.category)) {
    const v = String(raw[`dim_${d}`] ?? '').trim();
    if (v === '') {
      if (d !== 'sleeve' || details.sleeve === 'long') fieldErrors[`dim_${d}`] = 'required';
      continue;
    }
    const n = Number(v);
    if (!Number.isFinite(n)) fieldErrors[`dim_${d}`] = 'invalid';
    else dims[d] = n;
  }
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  const parsed = parseGarmentMeasurements(details.category, details.sleeve, dims);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      fieldErrors[`dim_${String(issue.path[0] ?? 'form')}`] ??= 'outOfRange';
    }
    return { ok: false, fieldErrors };
  }
  return { ok: true, dims: parsed.data };
}

export function echoItemFields(raw: Record<string, FormDataEntryValue>): Record<string, string> {
  return Object.fromEntries(
    ITEM_FIELD_KEYS.map((k) => [k, typeof raw[k] === 'string' ? raw[k] : '']),
  );
}
