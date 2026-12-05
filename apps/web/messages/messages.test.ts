import { describe, expect, it } from 'vitest';
import en from './en.json';
import fil from './fil.json';

function keys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object'
      ? keys(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

function placeholders(s: string): string[] {
  return [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]!).sort();
}

describe('messages', () => {
  it('has identical keys in en and fil', () => {
    expect(keys(fil).sort()).toEqual(keys(en).sort());
  });

  it('uses the same placeholders in both locales', () => {
    const get = (o: unknown, path: string) =>
      path.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown>)[k], o);
    for (const k of keys(en)) {
      expect(placeholders(String(get(fil, k))), k).toEqual(placeholders(String(get(en, k))));
    }
  });
});
