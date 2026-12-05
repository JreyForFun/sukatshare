import { desc, eq } from 'drizzle-orm';
import type { MeasurementMethod } from '@sukatshare/shared';
import type { Db } from '../client';
import { measurementSets } from '../schema/index';

export type MeasurementSetRow = typeof measurementSets.$inferSelect;

export interface SealedMeasurementInput {
  userId: string;
  method: MeasurementMethod;
  ciphertext: Uint8Array;
  iv: Uint8Array;
  authTag: Uint8Array;
  keyVersion: number;
  calibrated: boolean;
}

/** Stores an encrypted measurement set. The newest row is the current set. */
export async function saveSet(db: Db, input: SealedMeasurementInput): Promise<MeasurementSetRow> {
  const [row] = await db
    .insert(measurementSets)
    .values({
      ...input,
      ciphertext: Buffer.from(input.ciphertext),
      iv: Buffer.from(input.iv),
      authTag: Buffer.from(input.authTag),
    })
    .returning();
  if (!row) throw new Error('saveSet: insert returned no row');
  return row;
}

/** The user's current (newest) encrypted set. Callers must only decrypt for the owner. */
export async function latestSet(db: Db, userId: string): Promise<MeasurementSetRow | undefined> {
  const [row] = await db
    .select()
    .from(measurementSets)
    .where(eq(measurementSets.userId, userId))
    .orderBy(desc(measurementSets.createdAt), desc(measurementSets.id))
    .limit(1);
  return row;
}
