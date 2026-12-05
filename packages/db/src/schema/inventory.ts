import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { GarmentDims } from '@sukatshare/shared';
import {
  audienceEnum,
  categoryEnum,
  conditionEnum,
  donationStatusEnum,
  itemStatusEnum,
  sleeveEnum,
  styleEnum,
} from './enums';
import { createdAt } from './columns';
import { user } from './auth';
import { hubs } from './hubs';

export const donations = pgTable(
  'donations',
  {
    id: uuid().primaryKey().defaultRandom(),
    donorId: text().references(() => user.id, { onDelete: 'set null' }),
    hubId: uuid()
      .notNull()
      .references(() => hubs.id, { onDelete: 'restrict' }),
    description: text().notNull(),
    estItems: integer().notNull(),
    status: donationStatusEnum().notNull().default('pledged'),
    createdAt: createdAt(),
    receivedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index().on(t.donorId),
    index().on(t.hubId, t.status),
    check('donations_est_items_positive', sql`${t.estItems} > 0`),
  ],
);

export const items = pgTable(
  'items',
  {
    id: uuid().primaryKey().defaultRandom(),
    hubId: uuid()
      .notNull()
      .references(() => hubs.id, { onDelete: 'restrict' }),
    category: categoryEnum().notNull(),
    audience: audienceEnum().notNull(),
    schoolName: text(),
    style: styleEnum().notNull().default('any'),
    sizeLabel: text().notNull(),
    sleeve: sleeveEnum().notNull(),
    condition: conditionEnum().notNull(),
    measurements: jsonb().$type<GarmentDims>().notNull(),
    photoKey: text(),
    status: itemStatusEnum().notNull().default('available'),
    donationId: uuid().references(() => donations.id, { onDelete: 'set null' }),
    intakeBy: text().references(() => user.id, { onDelete: 'set null' }),
    intakeAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    notes: text(),
  },
  (t) => [
    index('items_available_by_category')
      .on(t.category, t.hubId)
      .where(sql`${t.status} = 'available'`),
    index().on(t.hubId, t.status, t.intakeAt.desc()),
    index().on(t.intakeBy),
    check('items_measurements_object', sql`jsonb_typeof(${t.measurements}) = 'object'`),
    index()
      .on(t.donationId)
      .where(sql`${t.donationId} is not null`),
  ],
);
