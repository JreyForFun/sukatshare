import { asc, eq } from 'drizzle-orm';
import { isMinorAgeBand, type AgeBand, type Purpose } from '@sukatshare/shared';
import type { Db } from '../client';
import { consents, seekerProfiles } from '../schema/index';

export type SeekerProfile = typeof seekerProfiles.$inferSelect;
export type Consent = typeof consents.$inferSelect;

export class GuardianRequiredError extends Error {
  constructor() {
    super('guardian name and contact are required for minors');
    this.name = 'GuardianRequiredError';
  }
}

export interface OnboardingInput {
  readonly ageBand: AgeBand;
  readonly purpose: Purpose;
  readonly consentVersion: string;
  readonly guardian?: { readonly name: string; readonly contact: string };
  readonly preferredHubId?: string | null;
}

/**
 * Saves (or updates) the seeker profile and records privacy + measurement consent,
 * plus guardian consent for minors. Consent rows are append-only history.
 */
export async function completeOnboarding(
  db: Db,
  userId: string,
  input: OnboardingInput,
): Promise<boolean> {
  const isMinor = isMinorAgeBand(input.ageBand);
  const guardian = isMinor ? input.guardian : undefined;
  if (isMinor && !guardian) throw new GuardianRequiredError();
  const now = new Date();
  const profile = {
    ageBand: input.ageBand,
    purpose: input.purpose,
    isMinor,
    guardianName: guardian?.name ?? null,
    guardianContact: guardian?.contact ?? null,
    guardianConsentAt: isMinor ? now : null,
    roomToGrow: isMinor,
    preferredHubId: input.preferredHubId ?? null,
  };
  // Onboarding runs once: a second call must not drop guardian details or duplicate consents.
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(seekerProfiles)
      .values({ userId, ...profile })
      .onConflictDoNothing({ target: seekerProfiles.userId })
      .returning({ userId: seekerProfiles.userId });
    if (inserted.length === 0) return false;
    const kinds = isMinor
      ? (['privacy', 'measurement', 'guardian'] as const)
      : (['privacy', 'measurement'] as const);
    await tx
      .insert(consents)
      .values(
        kinds.map((kind) => ({ userId, kind, version: input.consentVersion, grantedAt: now })),
      );
    return true;
  });
}

export async function getProfile(db: Db, userId: string): Promise<SeekerProfile | undefined> {
  const [row] = await db
    .select()
    .from(seekerProfiles)
    .where(eq(seekerProfiles.userId, userId))
    .limit(1);
  return row;
}

export async function listConsents(db: Db, userId: string): Promise<Consent[]> {
  return db
    .select()
    .from(consents)
    .where(eq(consents.userId, userId))
    .orderBy(asc(consents.grantedAt));
}
