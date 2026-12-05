import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { assertPhotoKey, type PhotoStorage } from './types';

/** Writes photos under a local directory (dev and single-server deployments). */
export function localDiskStorage(dir: string): PhotoStorage {
  const root = path.resolve(dir);
  const fileFor = (key: string) => {
    assertPhotoKey(key);
    return path.join(root, key);
  };
  return {
    async put(key, body) {
      await mkdir(root, { recursive: true });
      await writeFile(fileFor(key), body, { flag: 'wx' });
    },
    async get(key) {
      try {
        return await readFile(fileFor(key));
      } catch (err) {
        if (err instanceof Error && 'code' in err && err.code === 'ENOENT') return null;
        throw err;
      }
    },
    async delete(key) {
      await rm(fileFor(key), { force: true });
    },
  };
}
