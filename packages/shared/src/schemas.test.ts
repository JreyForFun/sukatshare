import { describe, expect, it } from 'vitest';
import {
  bodyMeasurementsSchema,
  garmentMeasurementsSchema,
  garmentDimsFor,
  parseGarmentMeasurements,
  measuredValueSchema,
  measurementPayloadSchema,
  toBodyMeasurements,
  toUncertainty,
} from './schemas';

const body = {
  height: 160,
  chest: 84,
  waist: 70,
  hip: 90,
  shoulder: 38,
  arm: 55,
  inseam: 72,
};

describe('bodyMeasurementsSchema', () => {
  it('accepts plausible body measurements', () => {
    expect(bodyMeasurementsSchema.parse(body)).toEqual(body);
  });

  it('rejects values outside human ranges', () => {
    expect(bodyMeasurementsSchema.safeParse({ ...body, height: 20 }).success).toBe(false);
    expect(bodyMeasurementsSchema.safeParse({ ...body, chest: 400 }).success).toBe(false);
  });

  it('rejects missing dims and unknown keys', () => {
    const { inseam: _omit, ...rest } = body;
    expect(bodyMeasurementsSchema.safeParse(rest).success).toBe(false);
    expect(bodyMeasurementsSchema.safeParse({ ...body, foot: 25 }).success).toBe(false);
  });
});

describe('measuredValueSchema', () => {
  it('requires a non-negative uncertainty and a known source', () => {
    expect(measuredValueSchema.parse({ value: 80, uncertainty: 3, source: 'camera' })).toBeTruthy();
    expect(
      measuredValueSchema.safeParse({ value: 80, uncertainty: -1, source: 'camera' }).success,
    ).toBe(false);
    expect(
      measuredValueSchema.safeParse({ value: 80, uncertainty: 1, source: 'guess' }).success,
    ).toBe(false);
  });
});

describe('garment measurements', () => {
  it('lists the dims for each category', () => {
    expect(garmentDimsFor('polo')).toEqual(['chest_flat', 'shoulder', 'sleeve', 'body_length']);
    expect(garmentDimsFor('blazer')).toEqual(['chest_flat', 'shoulder', 'sleeve', 'body_length']);
    expect(garmentDimsFor('pants')).toEqual(['waist_flat', 'hip_flat', 'inseam']);
    expect(garmentDimsFor('skirt')).toEqual(['waist_flat', 'hip_flat', 'length']);
  });

  it('accepts a polo with short sleeve and no sleeve length', () => {
    const r = parseGarmentMeasurements('polo', 'short', {
      chest_flat: 48,
      shoulder: 40,
      body_length: 68,
    });
    expect(r.success).toBe(true);
  });

  it('requires sleeve length when the sleeve is long', () => {
    const r = parseGarmentMeasurements('dress_shirt', 'long', {
      chest_flat: 52,
      shoulder: 44,
      body_length: 74,
    });
    expect(r.success).toBe(false);
  });

  it('rejects dims that belong to another category', () => {
    const r = parseGarmentMeasurements('pants', 'none', {
      waist_flat: 38,
      hip_flat: 50,
      inseam: 75,
      chest_flat: 40,
    });
    expect(r.success).toBe(false);
  });

  it('exposes a discriminated union by category', () => {
    const ok = garmentMeasurementsSchema.safeParse({
      category: 'skirt',
      dims: { waist_flat: 34, hip_flat: 48, length: 55 },
    });
    expect(ok.success).toBe(true);
    const bad = garmentMeasurementsSchema.safeParse({
      category: 'skirt',
      dims: { waist_flat: 0, hip_flat: 48, length: 55 },
    });
    expect(bad.success).toBe(false);
  });
});

describe('measurementPayloadSchema', () => {
  const v = (value: number) => ({ value, uncertainty: 2, source: 'camera' as const });
  const payload = {
    values: {
      height: v(160),
      chest: v(84),
      waist: v(70),
      hip: v(90),
      shoulder: v(38),
      arm: v(55),
      inseam: v(72),
    },
    calibrated: false,
  };

  it('accepts a full payload and converts it', () => {
    const p = measurementPayloadSchema.parse(payload);
    expect(toBodyMeasurements(p)).toEqual(body);
    expect(toUncertainty(p).chest).toBe(2);
  });

  it('rejects values outside plausible human ranges', () => {
    const bad = { ...payload, values: { ...payload.values, chest: v(1e6) } };
    expect(measurementPayloadSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects a missing dim', () => {
    const { arm: _a, ...values } = payload.values;
    expect(measurementPayloadSchema.safeParse({ ...payload, values }).success).toBe(false);
  });
});

describe('parseGarmentMeasurements data', () => {
  it('returns typed data on success and an error path for missing sleeve', () => {
    const ok = parseGarmentMeasurements('blazer', 'long', {
      chest_flat: 50,
      shoulder: 42,
      sleeve: 60,
      body_length: 72,
    });
    expect(ok.success && ok.data).toMatchObject({ sleeve: 60 });
    const bad = parseGarmentMeasurements('blazer', 'long', {
      chest_flat: 50,
      shoulder: 42,
      body_length: 72,
    });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues[0]?.path).toEqual(['sleeve']);
  });
});
