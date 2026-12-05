import { describe, expect, it } from 'vitest';
import type { BodyMeasurements } from '@sukatshare/shared';
import { rankItems } from './rank';
import type { FitItem } from './score';

const body: BodyMeasurements = {
  height: 165,
  chest: 88,
  waist: 74,
  hip: 92,
  shoulder: 40,
  arm: 56,
  inseam: 74,
};

const top = (id: string, chest_flat: number): FitItem & { id: string } => ({
  id,
  category: 'polo',
  sleeve: 'short',
  measurements: { chest_flat, shoulder: 41, body_length: 68 },
});

describe('rankItems', () => {
  it('orders by score, drops excluded and hidden items', () => {
    const items = [
      top('loose', 54), // 0.7 good
      top('perfect', 49), // 1 great
      top('tiny', 40), // excluded
      top('huge', 70), // chest 0 -> 0.4 hidden
      top('slightly-loose', 53), // 2 above -> 0.75 chest -> 0.85 great
    ];
    const ranked = rankItems(body, items);
    expect(ranked.map((r) => r.item.id)).toEqual(['perfect', 'slightly-loose', 'loose']);
    expect(ranked[0]!.result.label).toBe('great');
  });

  it('breaks ties by id for a stable order', () => {
    const ranked = rankItems(body, [top('b', 49), top('a', 49), top('c', 49)]);
    expect(ranked.map((r) => r.item.id)).toEqual(['a', 'b', 'c']);
  });

  it('passes options through and does not mutate the input', () => {
    const items = Object.freeze([top('x', 47.5)]);
    expect(rankItems(body, items)[0]!.result.label).toBe('great');
    // With room to grow chest +7 is 3 below min (+10) -> excluded
    expect(rankItems(body, items, { roomToGrow: true })).toEqual([]);
  });
});
