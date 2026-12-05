import 'server-only';
import type { ScoreOptions } from '@sukatshare/fit-engine';
import {
  toBodyMeasurements,
  toUncertainty,
  type Audience,
  type BodyMeasurements,
  type Purpose,
} from '@sukatshare/shared';
import { measurementsRepo, seekersRepo } from '@sukatshare/db';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { decryptMeasurements } from './measurement-crypto';

export const AUDIENCE_FOR_PURPOSE: Readonly<Record<Purpose, Audience>> = {
  school: 'school_uniform',
  interview: 'interview',
  work: 'workwear',
};

export interface SeekerFit {
  body: BodyMeasurements;
  opts: ScoreOptions;
}

export interface SeekerContext {
  purpose: Purpose;
  /** Null when the seeker has no (readable) measurements yet. */
  fit: SeekerFit | null;
}

/** Profile + latest decrypted measurements, used only to score items for this seeker. */
export async function seekerContext(userId: string): Promise<SeekerContext | null> {
  const db = await getDb();
  const [profile, row] = await Promise.all([
    seekersRepo.getProfile(db, userId),
    measurementsRepo.latestSet(db, userId),
  ]);
  if (!profile) return null;
  if (!row) return { purpose: profile.purpose, fit: null };
  try {
    const payload = decryptMeasurements(userId, row);
    return {
      purpose: profile.purpose,
      fit: {
        body: toBodyMeasurements(payload),
        opts: { roomToGrow: profile.roomToGrow, uncertainty: toUncertainty(payload) },
      },
    };
  } catch (err) {
    logger.error({ err, setId: row.id }, 'measurement decrypt failed');
    return { purpose: profile.purpose, fit: null };
  }
}
