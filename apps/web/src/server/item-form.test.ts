import { describe, expect, it } from 'vitest';
import { echoItemFields, itemDetailsSchema, parseDims } from './item-form';

describe('parseDims', () => {
  it('parses the category dims as numbers', () => {
    const r = parseDims(
      { dim_chest_flat: '48', dim_shoulder: '40.5', dim_body_length: '68', dim_inseam: '99' },
      { category: 'polo', sleeve: 'short' },
    );
    expect(r).toEqual({ ok: true, dims: { chest_flat: 48, shoulder: 40.5, body_length: 68 } });
  });

  it('requires sleeve length only for long sleeves', () => {
    const base = { dim_chest_flat: '48', dim_shoulder: '40', dim_body_length: '68' };
    expect(parseDims(base, { category: 'dress_shirt', sleeve: 'long' })).toEqual({
      ok: false,
      fieldErrors: { dim_sleeve: 'required' },
    });
    expect(parseDims(base, { category: 'dress_shirt', sleeve: 'short' }).ok).toBe(true);
  });

  it('flags non-numbers, blanks and out-of-range values', () => {
    expect(parseDims({ dim_waist_flat: 'abc' }, { category: 'pants', sleeve: 'none' })).toEqual({
      ok: false,
      fieldErrors: { dim_waist_flat: 'invalid', dim_hip_flat: 'required', dim_inseam: 'required' },
    });
    expect(
      parseDims(
        { dim_waist_flat: '500', dim_hip_flat: '50', dim_length: '60' },
        { category: 'skirt', sleeve: 'none' },
      ),
    ).toEqual({ ok: false, fieldErrors: { dim_waist_flat: 'outOfRange' } });
  });
});

describe('itemDetailsSchema', () => {
  it('normalizes optional text to null and defaults style', () => {
    const r = itemDetailsSchema.parse({
      category: 'polo',
      audience: 'school_uniform',
      sleeve: 'short',
      condition: 'good',
      sizeLabel: ' M ',
      schoolName: '',
    });
    expect(r).toMatchObject({ sizeLabel: 'M', schoolName: null, notes: null, style: 'any' });
  });

  it('echoes only known string fields', () => {
    const file = new File(['x'], 'a.jpg');
    const out = echoItemFields({ category: 'polo', photo: file, dim_shoulder: '40' });
    expect(out.category).toBe('polo');
    expect(out.dim_shoulder).toBe('40');
    expect('photo' in out).toBe(false);
  });
});

describe('sleeves', () => {
  it('forces sleeve "none" for bottoms', () => {
    const r = itemDetailsSchema.parse({
      category: 'pants',
      audience: 'workwear',
      sleeve: 'long',
      condition: 'good',
      sizeLabel: '30',
    });
    expect(r.sleeve).toBe('none');
  });
});
