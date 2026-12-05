import { eq } from 'drizzle-orm';
import type { Locale, Role } from '@sukatshare/shared';
import type { Db } from '../client';
import { user } from '../schema/index';

export type User = typeof user.$inferSelect;

export async function getUser(db: Db, id: string): Promise<User | undefined> {
  const [row] = await db.select().from(user).where(eq(user.id, id)).limit(1);
  return row;
}

export async function getUserByEmail(db: Db, email: string): Promise<User | undefined> {
  const [row] = await db.select().from(user).where(eq(user.email, email.toLowerCase())).limit(1);
  return row;
}

export async function setRole(db: Db, id: string, role: Role): Promise<void> {
  await db.update(user).set({ role }).where(eq(user.id, id));
}

export async function setLocale(db: Db, id: string, locale: Locale): Promise<void> {
  await db.update(user).set({ locale }).where(eq(user.id, id));
}
