import type { BodyMeasurements } from '@sukatshare/shared';
import { scoreItem, type FitItem, type FitResult, type ScoreOptions } from './score';

export interface Ranked<T> {
  readonly item: T;
  readonly result: FitResult;
}

const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Scores items and sorts best first (ties broken by id, locale-independent).
 * Excluded items are dropped, and so are items whose score falls below the
 * "might fit" threshold (label 'hidden').
 */
export function rankItems<T extends FitItem & { readonly id: string }>(
  body: BodyMeasurements,
  items: readonly T[],
  opts: ScoreOptions = {},
): Ranked<T>[] {
  return items
    .map((item) => ({ item, result: scoreItem(body, item, opts) }))
    .filter((r) => r.result.label !== 'hidden')
    .sort((a, b) => b.result.score - a.result.score || byId(a.item.id, b.item.id));
}
