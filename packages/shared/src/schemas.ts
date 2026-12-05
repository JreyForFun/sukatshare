import { z } from 'zod';
import type { Category, Sleeve } from './enums';

/** Body dimensions in cm. */
export const BODY_DIMS = ['height', 'chest', 'waist', 'hip', 'shoulder', 'arm', 'inseam'] as const;
export type BodyDim = (typeof BODY_DIMS)[number];

/** A finite number in [min, max] (z.number() already rejects NaN and Infinity). */
const range = (min: number, max: number) => z.number().min(min).max(max);

/** Plausible human ranges (children through adults). */
export const BODY_RANGES: Readonly<Record<BodyDim, readonly [number, number]>> = {
  height: [90, 220],
  chest: [50, 160],
  waist: [40, 160],
  hip: [50, 170],
  shoulder: [25, 60],
  arm: [30, 80],
  inseam: [35, 100],
};

export const bodyMeasurementsSchema = z.strictObject({
  height: range(...BODY_RANGES.height),
  chest: range(...BODY_RANGES.chest),
  waist: range(...BODY_RANGES.waist),
  hip: range(...BODY_RANGES.hip),
  shoulder: range(...BODY_RANGES.shoulder),
  arm: range(...BODY_RANGES.arm),
  inseam: range(...BODY_RANGES.inseam),
});
export type BodyMeasurements = z.infer<typeof bodyMeasurementsSchema>;

export const MEASUREMENT_SOURCES = ['camera', 'manual'] as const;
export const measuredValueSchema = z.strictObject({
  value: z.number().positive(),
  uncertainty: range(0, 20),
  source: z.enum(MEASUREMENT_SOURCES),
});
export type MeasuredValue = z.infer<typeof measuredValueSchema>;

const valueIn = (dim: BodyDim) =>
  measuredValueSchema.refine(
    (v) => v.value >= BODY_RANGES[dim][0] && v.value <= BODY_RANGES[dim][1],
    { message: `${dim} is outside the plausible range`, path: ['value'] },
  );

/** Per-dim value + uncertainty, as saved for a seeker (encrypted at rest). */
export const measurementPayloadSchema = z.strictObject({
  values: z.strictObject({
    height: valueIn('height'),
    chest: valueIn('chest'),
    waist: valueIn('waist'),
    hip: valueIn('hip'),
    shoulder: valueIn('shoulder'),
    arm: valueIn('arm'),
    inseam: valueIn('inseam'),
  } satisfies Record<BodyDim, z.ZodType>),
  calibrated: z.boolean(),
});
export type MeasurementPayload = z.infer<typeof measurementPayloadSchema>;

/** Plain body numbers from a measurement payload. */
export const toBodyMeasurements = (p: MeasurementPayload): BodyMeasurements => ({
  height: p.values.height.value,
  chest: p.values.chest.value,
  waist: p.values.waist.value,
  hip: p.values.hip.value,
  shoulder: p.values.shoulder.value,
  arm: p.values.arm.value,
  inseam: p.values.inseam.value,
});

/** Per-dim uncertainty from a measurement payload. */
export const toUncertainty = (p: MeasurementPayload): Record<BodyDim, number> => ({
  height: p.values.height.uncertainty,
  chest: p.values.chest.uncertainty,
  waist: p.values.waist.uncertainty,
  hip: p.values.hip.uncertainty,
  shoulder: p.values.shoulder.uncertainty,
  arm: p.values.arm.uncertainty,
  inseam: p.values.inseam.uncertainty,
});

// ---- Garments (flat cm, measured by hub staff) ----

export const GARMENT_DIMS = [
  'chest_flat',
  'shoulder',
  'sleeve',
  'body_length',
  'waist_flat',
  'hip_flat',
  'inseam',
  'length',
] as const;
export type GarmentDim = (typeof GARMENT_DIMS)[number];

const topDims = z.strictObject({
  chest_flat: range(25, 90),
  shoulder: range(25, 65),
  sleeve: range(10, 90).optional(),
  body_length: range(35, 100),
});
const bottomPantsDims = z.strictObject({
  waist_flat: range(20, 80),
  hip_flat: range(25, 90),
  inseam: range(30, 100),
});
const skirtDims = z.strictObject({
  waist_flat: range(20, 80),
  hip_flat: range(25, 90),
  length: range(25, 110),
});

const DIMS_SCHEMA_BY_CATEGORY = {
  polo: topDims,
  blouse: topDims,
  dress_shirt: topDims,
  tshirt: topDims,
  blazer: topDims,
  pants: bottomPantsDims,
  skirt: skirtDims,
} as const satisfies Record<Category, z.ZodType>;

export type GarmentDimsByCategory = {
  [C in Category]: z.infer<(typeof DIMS_SCHEMA_BY_CATEGORY)[C]>;
};
export type GarmentDims = GarmentDimsByCategory[Category];

export const garmentDimsFor = (category: Category): GarmentDim[] =>
  Object.keys(DIMS_SCHEMA_BY_CATEGORY[category].shape) as GarmentDim[];

const entry = <C extends Category>(c: C) =>
  z.strictObject({ category: z.literal(c), dims: DIMS_SCHEMA_BY_CATEGORY[c] });

export const garmentMeasurementsSchema = z.discriminatedUnion('category', [
  entry('polo'),
  entry('blouse'),
  entry('dress_shirt'),
  entry('tshirt'),
  entry('blazer'),
  entry('pants'),
  entry('skirt'),
]);
export type GarmentMeasurements = z.infer<typeof garmentMeasurementsSchema>;

export type GarmentParseResult =
  { success: true; data: GarmentDims } | { success: false; error: z.ZodError };

/** Validates garment dims for a category; long sleeves require a sleeve length. */
export function parseGarmentMeasurements(
  category: Category,
  sleeve: Sleeve,
  dims: unknown,
): GarmentParseResult {
  const parsed = DIMS_SCHEMA_BY_CATEGORY[category].safeParse(dims);
  if (!parsed.success) return { success: false, error: parsed.error };
  const data: GarmentDims = parsed.data;
  if (sleeve === 'long' && !('sleeve' in data && typeof data.sleeve === 'number')) {
    return {
      success: false,
      error: new z.ZodError([
        {
          code: 'custom',
          message: 'sleeve length is required for long sleeves',
          path: ['sleeve'],
          input: dims,
        },
      ]),
    };
  }
  return { success: true, data };
}
