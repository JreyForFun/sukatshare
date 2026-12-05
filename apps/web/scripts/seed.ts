/**
 * Demo seed: `npm run db:seed` (needs DATABASE_URL and MEASUREMENT_KEY_V1 in the environment).
 * Creates 3 fictional "(demo)" hubs, 150 available items, demo accounts for every role and
 * ~40 past reservations with fit feedback so the dashboards have data. Safe to re-run: it
 * stops if demo hubs already exist. Demo passwords are for local demos only.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import {
  CONSENT_VERSION,
  type FeedbackResult,
  type MeasurementPayload,
  type Role,
} from '@sukatshare/shared';
import {
  createDb,
  donationsRepo,
  hubsRepo,
  impactRepo,
  itemsRepo,
  measurementsRepo,
  reservationsRepo,
  schema,
  seekersRepo,
  type Db,
} from '@sukatshare/db';
import { migrateDb } from '@sukatshare/db/migrate';
import { impactSnapshot } from '@sukatshare/db/jobs';
import { seal } from '../src/server/crypto-core';
import { DEMO_HUBS, demoBody, demoItems, mulberry32 } from '../src/seed/demo-data';

const SEED = 20261205;
const DAY_MS = 86_400_000;
const PASSWORD = process.env.DEMO_PASSWORD ?? 'sukatshare-demo';
const HISTORY = 40;

const log = (msg: string) => process.stdout.write(`${msg}\n`);

function measurementKey(): Buffer {
  const key = Buffer.from(process.env.MEASUREMENT_KEY_V1 ?? '', 'base64');
  if (key.length !== 32) throw new Error('MEASUREMENT_KEY_V1 must be a base64 32-byte key');
  return key;
}

async function createAccount(db: Db, name: string, email: string, role: Role): Promise<string> {
  const id = randomUUID();
  await db.insert(schema.user).values({ id, name, email, role, emailVerified: true });
  await db.insert(schema.account).values({
    id: randomUUID(),
    accountId: id,
    providerId: 'credential',
    userId: id,
    password: await hashPassword(PASSWORD),
  });
  return id;
}

async function saveMeasurements(db: Db, key: Buffer, userId: string, profile: 'adult' | 'teen') {
  const body = demoBody(profile, mulberry32(userId.length * 7919));
  const payload: MeasurementPayload = {
    calibrated: false,
    values: Object.fromEntries(
      Object.entries(body).map(([d, value]) => [d, { value, uncertainty: 1, source: 'manual' }]),
    ) as MeasurementPayload['values'],
  };
  const sealed = seal(JSON.stringify(payload), userId, new Map([[1, key]]), 1);
  await measurementsRepo.saveSet(db, { userId, method: 'manual', calibrated: false, ...sealed });
}

/** Weighted like real feedback: mostly "fits". */
const FEEDBACK: readonly FeedbackResult[] = [
  ...Array<FeedbackResult>(8).fill('fits'),
  'too_big',
  'too_small',
];

async function seedHistory(db: Db, hubIds: string[], staffIds: string[], seekerIds: string[]) {
  const rand = mulberry32(SEED + 1);
  const past = demoItems(SEED + 2).slice(0, HISTORY);
  let collected = 0;
  for (const [i, spec] of past.entries()) {
    const createdAt = new Date(Date.now() - (5 + Math.floor(rand() * 150)) * DAY_MS);
    const { hubIndex, ...fields } = spec;
    const item = await itemsRepo.createItem(db, {
      ...fields,
      hubId: hubIds[hubIndex]!,
      intakeBy: staffIds[hubIndex],
      intakeAt: new Date(createdAt.getTime() - 3 * DAY_MS),
    });
    const seekerId = seekerIds[i % seekerIds.length]!;
    const res = await reservationsRepo.reserve(db, {
      itemId: item.id,
      seekerId,
      pickupCodeHash: randomBytes(32).toString('hex'),
      holdHours: 72,
      maxActive: 1_000,
      now: createdAt,
    });
    if (!res.ok) continue;
    // About 1 in 8 holds were never picked up; expireAllDue below marks them expired.
    if (rand() < 0.125) continue;
    // Backdated hand-over. The app's collect() rightly refuses holds whose time has passed,
    // so history is written directly (same fields collect() sets).
    const collectedAt = new Date(createdAt.getTime() + (1 + rand()) * DAY_MS);
    await db
      .update(schema.reservations)
      .set({ status: 'collected', collectedAt, collectedBy: staffIds[hubIndex] })
      .where(eq(schema.reservations.id, res.reservation.id));
    await db.update(schema.items).set({ status: 'collected' }).where(eq(schema.items.id, item.id));
    collected++;
    if (rand() < 0.85) {
      const result = FEEDBACK[Math.floor(rand() * FEEDBACK.length)]!;
      await reservationsRepo.submitFeedback(db, res.reservation.id, seekerId, { result });
      await db
        .update(schema.fitFeedback)
        .set({ createdAt: new Date(collectedAt.getTime() + DAY_MS) })
        .where(eq(schema.fitFeedback.reservationId, res.reservation.id));
    }
  }
  const expired = await reservationsRepo.expireAllDue(db);
  log(`history: ${collected} handed over, ${expired} expired`);
}

async function main(): Promise<void> {
  const key = measurementKey();
  const handle = await createDb();
  try {
    await migrateDb(handle);
    if (await impactRepo.isDemoData(handle.db)) {
      log('demo data already present; nothing to do');
      return;
    }
    // All or nothing: a failed run leaves no half-seeded data behind.
    await handle.db.transaction((tx) => seedAll(tx, key));
    // Outside the transaction: the snapshot runs its aggregate queries in parallel.
    await impactSnapshot(handle.db);
  } finally {
    await handle.close();
  }
}

async function seedAll(db: Db, key: Buffer): Promise<void> {
  const hubIds: string[] = [];
  for (const h of DEMO_HUBS) hubIds.push((await hubsRepo.createHub(db, h)).id);

  await createAccount(db, 'Ada Admin (demo)', 'admin@demo.sukatshare.test', 'admin');
  const staffIds: string[] = [];
  for (const [i, hubId] of hubIds.entries()) {
    const id = await createAccount(
      db,
      `Hub Staff ${i + 1} (demo)`,
      `staff${i + 1}@demo.sukatshare.test`,
      'hub_staff',
    );
    await hubsRepo.assignStaff(db, hubId, id);
    staffIds.push(id);
  }
  const donor = await createAccount(db, 'Dina Donor (demo)', 'donor@demo.sukatshare.test', 'donor');
  await donationsRepo.createPledge(db, {
    donorId: donor,
    hubId: hubIds[0]!,
    description: '6 school polos and 2 pairs of pants, washed and ironed',
    estItems: 8,
  });

  const seeker = await createAccount(
    db,
    'Joy Jobseeker (demo)',
    'seeker@demo.sukatshare.test',
    'seeker',
  );
  await seekersRepo.completeOnboarding(db, seeker, {
    ageBand: '25_plus',
    purpose: 'interview',
    consentVersion: CONSENT_VERSION,
    preferredHubId: hubIds[1],
  });
  await saveMeasurements(db, key, seeker, 'adult');

  const student = await createAccount(
    db,
    'Sam Student (demo)',
    'student@demo.sukatshare.test',
    'seeker',
  );
  await seekersRepo.completeOnboarding(db, student, {
    ageBand: '13_17',
    purpose: 'school',
    consentVersion: CONSENT_VERSION,
    guardian: { name: 'Gina Guardian (demo)', contact: '0917 000 0000' },
    preferredHubId: hubIds[0],
  });
  await saveMeasurements(db, key, student, 'teen');

  const pastSeekers: string[] = [];
  for (let i = 1; i <= 12; i++) {
    pastSeekers.push(
      await createAccount(db, `Past Seeker ${i} (demo)`, `past${i}@demo.sukatshare.test`, 'seeker'),
    );
  }

  for (const { hubIndex, ...fields } of demoItems(SEED)) {
    await itemsRepo.createItem(db, {
      ...fields,
      hubId: hubIds[hubIndex]!,
      intakeBy: staffIds[hubIndex],
    });
  }
  log(`items: ${demoItems(SEED).length} available`);

  await seedHistory(db, hubIds, staffIds, pastSeekers);
  log(`done. Demo accounts use the password "${PASSWORD}" (demo only).`);
}

await main();
