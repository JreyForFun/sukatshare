export type SearchParams = Record<string, string | string[] | undefined>;

/** First value of a search param (Next gives arrays for repeated keys). */
export const firstParam = (v: string | string[] | undefined): string | undefined =>
  Array.isArray(v) ? v[0] : v;
