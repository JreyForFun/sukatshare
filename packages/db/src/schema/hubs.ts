import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  pgTable,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { hubKindEnum } from './enums';
import { createdAt } from './columns';
import { user } from './auth';

export const hubs = pgTable(
  'hubs',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    kind: hubKindEnum().notNull(),
    address: text().notNull(),
    city: text().notNull(),
    lat: doublePrecision(),
    lng: doublePrecision(),
    hours: text().notNull().default(''),
    contact: text().notNull().default(''),
    active: boolean().notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    check('hubs_lat_range', sql`${t.lat} is null or ${t.lat} between -90 and 90`),
    check('hubs_lng_range', sql`${t.lng} is null or ${t.lng} between -180 and 180`),
  ],
);

export const hubStaff = pgTable(
  'hub_staff',
  {
    hubId: uuid()
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.hubId, t.userId] }), index().on(t.userId)],
);
