import { sql } from 'drizzle-orm';
import {
  bigserial,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { categoryEnum } from './enums';
import { createdAt } from './columns';
import { user } from './auth';

export const notifications = pgTable(
  'notifications',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text().notNull(),
    payload: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.userId, t.createdAt.desc()),
    // One pickup reminder per reservation, even if two job runners overlap.
    uniqueIndex('notifications_pickup_reminder_once')
      .on(sql`(${t.payload}->>'reservationId')`)
      .where(sql`${t.kind} = 'pickup.reminder'`),
  ],
);

/** Labeled estimates, editable by admin. */
export const impactSettings = pgTable(
  'impact_settings',
  {
    category: categoryEnum().primaryKey(),
    avgWeightKg: numeric({ precision: 6, scale: 3, mode: 'number' }).notNull(),
    avgNewPricePhp: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull(),
  },
  (t) => [
    check('impact_weight_positive', sql`${t.avgWeightKg} > 0`),
    check('impact_price_nonnegative', sql`${t.avgNewPricePhp} >= 0`),
  ],
);

/** Audit trail. actor_id is kept as plain text so rows survive account deletion (anonymized). */
export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial({ mode: 'number' }).primaryKey(),
    actorId: text(),
    action: text().notNull(),
    entity: text().notNull(),
    entityId: text(),
    meta: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.at.desc()), index().on(t.actorId), index().on(t.entity, t.entityId)],
);

/** Product metric events (e.g. measure_started). */
export const events = pgTable(
  'events',
  {
    id: bigserial({ mode: 'number' }).primaryKey(),
    userId: text().references(() => user.id, { onDelete: 'set null' }),
    name: text().notNull(),
    props: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.name, t.at), index().on(t.userId)],
);

/** Fixed-window rate limit counters. */
export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text().primaryKey(),
    windowStart: timestamp({ withTimezone: true }).notNull(),
    count: integer().notNull(),
  },
  (t) => [check('rate_limits_count_nonnegative', sql`${t.count} >= 0`)],
);

/** Daily impact snapshot written by the worker. */
export const impactSnapshots = pgTable('impact_snapshots', {
  day: date({ mode: 'string' }).primaryKey(),
  data: jsonb().$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
});
