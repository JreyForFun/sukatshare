# SukatShare

Free clothing exchange that matches donated school uniforms and work clothes to low-income students and job seekers in the Philippines, using guided self-measurement on their own phone. _Sukat_ is Filipino for "measure" or "size".

Donated clothes often go unused because nobody knows whether they will fit. SukatShare measures both sides:

- **Seekers** take two photos with their phone. Pose detection runs in the browser and only the resulting numbers are kept. The photos never leave the device.
- **Partner hubs** (schools, community centers, barangay halls) measure each donated garment at intake.
- **A transparent fit engine** compares the two and explains every match ("chest fits well, sleeves 2 cm long").
- **Pickup and feedback:** seekers reserve an item, collect it at the hub with a pickup code, then say whether it fit.

## Features

| Role                                   | What they can do                                                                                                                                                                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Seeker (student, guardian, job seeker) | Onboarding with consent (guardian consent for minors). Camera measurement (front and side) or tape-measure entry. Fit-ranked matches with plain-language reasons. Reserve up to 3 items, show a pickup code and QR, and report the fit. In-app notifications. Export or delete their data. |
| Donor                                  | Pledge clothes to a hub and track the pledge                                                                                                                                                                                                                                               |
| Hub staff                              | Guided garment intake with photo. Inventory. Pickup desk (code lookup and hand-over). No-shows. Received pledges.                                                                                                                                                                          |
| Admin                                  | Hubs and staff accounts. Impact dashboard (filters, charts with table fallbacks). Impact estimate settings. Audit log.                                                                                                                                                                     |
| Public                                 | `/impact` headline numbers, labelled as estimates (and as demo data when seeded)                                                                                                                                                                                                           |

Both English and Filipino are supported. The app is mobile-first, targets WCAG 2.2 AA with 44 px touch targets, and has a skip link and focus management throughout.

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Seeker's phone (browser)"]
    CAM[Camera / gallery] --> MP["MediaPipe Pose<br/>(self-hosted WASM + model)"]
    MP --> MEAS["@sukatshare/measure<br/>pure geometry"]
    MEAS -->|numbers only| UI[Review & save]
  end

  subgraph Web["apps/web · Next.js 16 App Router"]
    SA[Server actions + route handlers<br/>zod at every boundary]
    AUTH[Better Auth<br/>roles, sessions]
    FIT["@sukatshare/fit-engine<br/>pure, versioned rules"]
    CRYPTO["AES-256-GCM<br/>measurements bound to user id"]
  end

  subgraph Data
    PG[(Postgres 17<br/>Drizzle ORM)]
    FILES[(Garment photos<br/>local disk or S3/R2)]
  end

  WORKER["apps/worker · pg-boss<br/>expire holds · reminders · impact snapshots"]

  UI -->|server action| SA
  SA --> AUTH
  SA --> FIT
  SA --> CRYPTO --> PG
  SA --> PG
  SA --> FILES
  WORKER --> PG
```

| Package               | Purpose                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------- |
| `apps/web`            | Next.js app (UI, server actions, API routes, i18n, CSP, rate limits)                                    |
| `apps/worker`         | pg-boss jobs on Asia/Manila schedules. Hosts without a worker can call `POST /api/cron/expire` instead. |
| `packages/fit-engine` | Pure fit scoring and ranking with versioned ease rules. 90%+ test coverage.                             |
| `packages/measure`    | Pure measurement math from pose landmarks and segmentation masks. 90%+ test coverage.                   |
| `packages/db`         | Drizzle schema, migrations, repositories (scoped by hub), jobs                                          |
| `packages/shared`     | Zod schemas, enums, impact formulas, notification kinds                                                 |

## Privacy by design

- **Body photos never leave the device.** MediaPipe runs in the browser from our own origin, and the CSP blocks third-party connections. An e2e test (`privacy-no-upload.spec.ts`) fails if an image is uploaded.
- **Only numbers are stored**, encrypted with AES-256-GCM. The user id is the associated data, so a row cannot be moved to another account.
- **Hub staff and donors never see seeker measurements.** Staff see only a shortened name ("Sam S.") on the waiting list, and the full name only after a valid pickup code.
- **Pickup codes** are HMAC-derived. Only a hash is stored, and lookups are rate-limited per staff member.
- **Self-service JSON export and account deletion.** Audit rows are anonymised on deletion.
- Minors need guardian consent, and measurements can't be saved until consent is recorded.

## Quick start (local)

You need Node 22 or later (developed on Node 26), npm, and Docker.

```bash
docker compose up -d          # Postgres 17 on localhost:5433
npm ci
```

Set these variables in your shell or your usual local env setup:

```bash
export DATABASE_URL=postgres://sukatshare:sukatshare_dev@localhost:5433/sukatshare
export BETTER_AUTH_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
export BETTER_AUTH_URL=http://localhost:3000
export MEASUREMENT_KEY_V1=$(node -e "console.log(require('crypto').randomBytes(32).toString('base64'))")
export PICKUP_CODE_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
export CRON_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
export STORAGE_DRIVER=local
```

Keep `MEASUREMENT_KEY_V1` stable. Measurements saved under one key can't be read with another.

```bash
npm run db:migrate
npm run db:seed               # demo hubs, 150 items, demo accounts, past reservations
npm run dev                   # http://localhost:3000
npm run start --workspace @sukatshare/worker   # optional: background jobs
```

### Demo accounts (local demo only)

All demo accounts use the password `sukatshare-demo`. Set `DEMO_PASSWORD` before seeding to change it. Never seed demo accounts into a real deployment.

| Email                                                   | Role                                                       |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `admin@demo.sukatshare.test`                            | Admin                                                      |
| `staff1@demo.sukatshare.test` (also `staff2`, `staff3`) | Hub staff, one per demo hub                                |
| `donor@demo.sukatshare.test`                            | Donor                                                      |
| `seeker@demo.sukatshare.test`                           | Adult job seeker, already measured                         |
| `student@demo.sukatshare.test`                          | Student aged 13–17 with guardian consent, already measured |

The seed is all-or-nothing and does nothing if demo hubs already exist.

### Live demo on phones (same Wi-Fi)

Phone browsers only allow the camera on HTTPS pages, and `npm run dev` is plain HTTP. To demo the measurement flow on real phones from your laptop:

```bash
npm run build
npm run demo:https            # options: -- --port 8443 --host 192.168.1.20
```

It starts the built app behind HTTPS on your Wi-Fi address and prints the link to open on the phones, for example `https://192.168.1.20:8443`.

- **Certificate warning:** the certificate is made on your laptop, so each phone shows a warning once. Tap **Advanced**, then **Proceed**.
- **Sign-in settings:** `BETTER_AUTH_URL` and `TRUST_PROXY` are set for you. The other variables come from your shell, as for `npm run start`.
- **Phones can't connect?**
  - Allow Node.js on **Private** networks when Windows Firewall asks.
  - Venue Wi-Fi often blocks devices from reaching each other. Turn on a phone hotspot and connect the laptop and the other phones to it.
- **Photos stay on the phones:** body photos still never leave the phone. Only measurement numbers reach your laptop.

The deployed site ([docs/deploy.md](docs/deploy.md)) already has real HTTPS. Use this when you have no deployment, or as a backup if the venue's internet fails.

## Environment variables

| Variable                             | Required               | Notes                                                                                                                          |
| ------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                       | yes                    | Postgres connection string                                                                                                     |
| `DB_DRIVER`                          | no                     | `pg` (default) or `pglite` (in-process, for tests)                                                                             |
| `BETTER_AUTH_SECRET`                 | yes                    | 32 or more characters                                                                                                          |
| `BETTER_AUTH_URL`                    | yes                    | Public base URL                                                                                                                |
| `MEASUREMENT_KEY_V1`                 | yes                    | Base64 of 32 random bytes                                                                                                      |
| `PICKUP_CODE_SECRET`                 | yes                    | 32 or more characters                                                                                                          |
| `CRON_SECRET`                        | for `/api/cron/expire` | 32 or more characters, sent as `Authorization: Bearer …` (POST)                                                                |
| `STORAGE_DRIVER`                     | yes                    | `local` (with `UPLOAD_DIR`) or `s3` (with `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) |
| `TRUST_PROXY`                        | in production          | `1` behind a reverse proxy (client IP from `X-Forwarded-For`), else `0`                                                        |
| `DEPLOY_ENV`                         | in production          | `production` turns on boot checks that refuse test secrets, weak keys and the e2e fake detector                                |
| `AUTH_SIGNIN_MAX`, `AUTH_SIGNUP_MAX` | no                     | Rate limits (default 5 per minute and 10 per hour)                                                                             |
| `LOG_LEVEL`                          | no                     | pino level, default `info`                                                                                                     |

See [docs/deploy.md](docs/deploy.md) for a step-by-step free deployment (Vercel, Neon, Supabase Storage, GitHub Actions).

## Scripts

| Command                                  | What it does                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| `npm run dev`                            | Next.js dev server                                                                            |
| `npm run build`                          | Build all workspaces                                                                          |
| `npm run lint` / `npm run typecheck`     | ESLint (zero warnings) / TypeScript strict                                                    |
| `npm test`                               | Vitest unit and integration tests (PGlite, no Docker needed)                                  |
| `npm run test:coverage`                  | Same, with coverage                                                                           |
| `npm run test:e2e`                       | Resets the e2e database and runs Playwright. Needs `npm run build` and Docker Postgres first. |
| `npm run db:migrate` / `npm run db:seed` | Apply migrations / load demo data                                                             |
| `npm run demo:https`                     | Serve the built app over HTTPS on your Wi-Fi, so phones can use the camera in a live demo     |
| `node scripts/screenshots.mjs`           | Capture key screens into `docs/screenshots/` (needs a running, seeded app)                    |

## Testing

- **Unit and integration (Vitest):** fit engine and measurement math (TDD, 90%+ coverage), repositories on PGlite (reservations, races, deletion, impact), server actions (pickup authorization and brute-force limits), the cron route, crypto, the deploy guard, and i18n placeholder parity.
- **Race tests on real Postgres** (`phase7.pg.test.ts`). These run when `PG_RACE_URL` is set, as CI does.
- **End to end (Playwright, Pixel 7 profile):**
  - auth and role guards;
  - privacy export and delete;
  - donor pledges;
  - hub intake;
  - camera measurement (fake detector), plus loading the real on-device model;
  - manual entry;
  - the "no image upload" check;
  - reserve, then pickup by code, then fit feedback;
  - admin impact and audit;
  - the public impact page;
  - cron authentication.

## Docs

- [Demo video script](docs/demo-video-script.md)
- [Devpost submission](docs/devpost-submission.md)
- [Deploy guide (free)](docs/deploy.md)
- [Calibration protocol](docs/calibration.md)

## License

MIT
