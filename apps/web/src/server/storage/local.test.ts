import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { localDiskStorage } from './local';
import type { PhotoStorage } from './types';

let dir: string;
let store: PhotoStorage;
const KEY = '123e4567-e89b-42d3-a456-426614174000.webp';

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'sukat-photos-'));
  store = localDiskStorage(dir);
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('local photo storage', () => {
  it('puts, gets and deletes by key', async () => {
    await store.put(KEY, Buffer.from('webp-bytes'), 'image/webp');
    expect((await store.get(KEY))?.toString()).toBe('webp-bytes');
    await store.delete(KEY);
    expect(await store.get(KEY)).toBeNull();
  });

  it('never overwrites an existing key', async () => {
    await store.put(KEY, Buffer.from('a'), 'image/webp');
    await expect(store.put(KEY, Buffer.from('b'), 'image/webp')).rejects.toThrow();
  });

  it('rejects keys that could escape the directory', async () => {
    await expect(store.get('../../etc/passwd')).rejects.toThrow('invalid photo key');
    await expect(store.put('x.webp', Buffer.from('a'), 'image/webp')).rejects.toThrow();
  });
});
