import { describe, expect, it } from 'vitest';
import { bodyMeasurementsSchema, parseGarmentMeasurements } from '@sukatshare/shared';
import { DEMO_HUBS, demoBody, demoItems, mulberry32 } from './demo-data';

describe('demo data', () => {
  it('labels every hub as demo data', () => {
    expect(DEMO_HUBS).toHaveLength(3);
    for (const h of DEMO_HUBS) expect(h.name.endsWith('(demo)')).toBe(true);
  });

  it('is deterministic for a seed', () => {
    expect(demoItems(42)).toEqual(demoItems(42));
    expect(demoItems(42)).not.toEqual(demoItems(7));
  });

  it('makes about 150 items with valid garment measurements', () => {
    const items = demoItems(1);
    expect(items.length).toBe(150);
    for (const i of items) {
      const parsed = parseGarmentMeasurements(i.category, i.sleeve, i.measurements);
      expect(parsed.success, `${i.category} ${i.sizeLabel}`).toBe(true);
      expect(i.hubIndex).toBeGreaterThanOrEqual(0);
      expect(i.hubIndex).toBeLessThan(DEMO_HUBS.length);
    }
    expect(new Set(items.map((i) => i.category)).size).toBe(7);
  });

  it('grows garments with the size label', () => {
    const polos = demoItems(3).filter((i) => i.category === 'polo' && i.sizeLabel === 'S');
    const big = demoItems(3).filter((i) => i.category === 'polo' && i.sizeLabel === 'XL');
    const chest = (xs: typeof polos) =>
      xs.reduce((a, i) => a + (i.measurements as { chest_flat: number }).chest_flat, 0) / xs.length;
    expect(chest(big)).toBeGreaterThan(chest(polos) + 8);
  });

  it('builds plausible body measurements', () => {
    const rand = mulberry32(5);
    for (const profile of ['adult', 'teen'] as const) {
      expect(bodyMeasurementsSchema.safeParse(demoBody(profile, rand)).success).toBe(true);
    }
  });
});
