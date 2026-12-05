import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbHandle } from '../client';
import { createTestDb, insertTestUser } from '../testing/index';
import { measurementsRepo } from './index';

let h: DbHandle;
beforeAll(async () => {
  h = await createTestDb();
});
afterAll(async () => {
  await h.close();
});

const sealed = (n: number) => ({
  ciphertext: new Uint8Array([n, n, n]),
  iv: new Uint8Array(12).fill(n),
  authTag: new Uint8Array(16).fill(n),
  keyVersion: 1,
});

describe('measurements repository', () => {
  it('returns the newest set for the user only', async () => {
    const a = await insertTestUser(h);
    const b = await insertTestUser(h);
    expect(await measurementsRepo.latestSet(h.db, a)).toBeUndefined();
    await measurementsRepo.saveSet(h.db, {
      userId: a,
      method: 'camera',
      calibrated: false,
      ...sealed(1),
    });
    await new Promise((r) => setTimeout(r, 5));
    const second = await measurementsRepo.saveSet(h.db, {
      userId: a,
      method: 'manual',
      calibrated: false,
      ...sealed(2),
    });
    const latest = await measurementsRepo.latestSet(h.db, a);
    expect(latest?.id).toBe(second.id);
    expect(latest?.method).toBe('manual');
    expect(Buffer.from(latest!.ciphertext)).toEqual(Buffer.from([2, 2, 2]));
    expect(await measurementsRepo.latestSet(h.db, b)).toBeUndefined();
  });

  it('rejects malformed iv or tag lengths at the database', async () => {
    const u = await insertTestUser(h);
    await expect(
      measurementsRepo.saveSet(h.db, {
        userId: u,
        method: 'camera',
        calibrated: false,
        ...sealed(3),
        iv: new Uint8Array(4),
      }),
    ).rejects.toThrow();
  });
});
