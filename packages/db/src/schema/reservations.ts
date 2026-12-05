import { sql } from 'drizzle-orm';
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { feedbackResultEnum, reservationStatusEnum } from './enums';
import { createdAt } from './columns';
import { user } from './auth';
import { items } from './inventory';

export const reservations = pgTable(
  'reservations',
  {
    id: uuid().primaryKey().defaultRandom(),
    itemId: uuid()
      .notNull()
      .references(() => items.id, { onDelete: 'restrict' }),
    seekerId: text().references(() => user.id, { onDelete: 'set null' }),
    status: reservationStatusEnum().notNull().default('active'),
    pickupCodeHash: text().notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    collectedAt: timestamp({ withTimezone: true }),
    collectedBy: text().references(() => user.id, { onDelete: 'set null' }),
  },
  (t) => [
    uniqueIndex('reservations_one_active_per_item')
      .on(t.itemId)
      .where(sql`${t.status} = 'active'`),
    index().on(t.seekerId, t.status),
    index().on(t.status, t.expiresAt),
    index().on(t.itemId),
    index('reservations_active_pickup_code')
      .on(t.pickupCodeHash)
      .where(sql`${t.status} = 'active'`),
    index().on(t.collectedBy),
    index('reservations_collected_at')
      .on(t.collectedAt)
      .where(sql`${t.status} = 'collected'`),
    check('reservations_expiry_after_create', sql`${t.expiresAt} > ${t.createdAt}`),
    check(
      'reservations_collected_consistent',
      sql`(${t.status} = 'collected') = (${t.collectedAt} is not null)`,
    ),
  ],
);

export const fitFeedback = pgTable('fit_feedback', {
  reservationId: uuid()
    .primaryKey()
    .references(() => reservations.id, { onDelete: 'cascade' }),
  result: feedbackResultEnum().notNull(),
  dims: jsonb().$type<Record<string, 'fits' | 'too_small' | 'too_big'>>(),
  comment: text(),
  createdAt: createdAt(),
});
