import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { ageBandEnum, consentKindEnum, measurementMethodEnum, purposeEnum } from './enums';
import { bytea, createdAt, updatedAt } from './columns';
import { user } from './auth';
import { hubs } from './hubs';

export const seekerProfiles = pgTable(
  'seeker_profiles',
  {
    userId: text()
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    ageBand: ageBandEnum().notNull(),
    purpose: purposeEnum().notNull(),
    isMinor: boolean().notNull(),
    guardianName: text(),
    guardianContact: text(),
    guardianConsentAt: timestamp({ withTimezone: true }),
    roomToGrow: boolean().notNull(),
    preferredHubId: uuid().references(() => hubs.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.preferredHubId),
    check(
      'seeker_minor_matches_age_band',
      sql`${t.isMinor} = (${t.ageBand} in ('under_13', '13_17'))`,
    ),
    check(
      'seeker_minor_has_guardian',
      sql`not ${t.isMinor} or (${t.guardianName} is not null and ${t.guardianContact} is not null and ${t.guardianConsentAt} is not null)`,
    ),
  ],
);

export const consents = pgTable(
  'consents',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: consentKindEnum().notNull(),
    version: text().notNull(),
    grantedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index().on(t.userId),
    check(
      'consents_revoked_after_granted',
      sql`${t.revokedAt} is null or ${t.revokedAt} >= ${t.grantedAt}`,
    ),
  ],
);

/** Encrypted body measurements. The newest row per user is the current set. */
export const measurementSets = pgTable(
  'measurement_sets',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    method: measurementMethodEnum().notNull(),
    ciphertext: bytea().notNull(),
    iv: bytea().notNull(),
    authTag: bytea().notNull(),
    keyVersion: integer().notNull(),
    calibrated: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.userId, t.createdAt.desc()),
    check('measurement_key_version_positive', sql`${t.keyVersion} > 0`),
    check('measurement_iv_len', sql`octet_length(${t.iv}) = 12`),
    check('measurement_tag_len', sql`octet_length(${t.authTag}) = 16`),
  ],
);
