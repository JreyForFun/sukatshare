# SukatShare Build Plan (autonomous run)

Source PRD: `.claude/PRPs/prds/sukatshare.prd.md`. Progress log: `.claude/PRPs/plans/PROGRESS.md` (create in Phase 0, update after every phase).

## Execution Protocol

The user is away during the build. Follow these rules without asking:

1. Work phases in order, 0 -> 10. Tick tasks `[x]` in this file as they finish, and set the phase status in the PRD table.
2. Before starting a phase, re-read its section here and the latest `PROGRESS.md` entry. This is how work resumes after context compaction.
3. Use TDD (tests first, red -> green -> refactor) for `packages/fit-engine`, `packages/measure`, `packages/shared`, and all server actions or services with business rules (ECC `tdd-workflow`).
4. Phase gate. A phase is done only when all of these pass:
   - `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
   - from Phase 4 on: `npm run test:e2e` for the specs listed in that phase
   - the review pass: run the `code-reviewer` agent on the phase diff, plus `typescript-reviewer`. Add `security-reviewer` for Phases 4, 5, 6, 7 and 9, `a11y-architect` for Phases 6, 7 and 9, and `database-reviewer` for Phases 1 and 7. Fix every CRITICAL and HIGH finding. Log MEDIUM and LOW in `PROGRESS.md`.
5. **Commit every logical change, not just each phase** (rule added 2026-12-06; apply it from the next change onward and don't rewrite earlier history). Each finished task, feature, fix, test addition, refactor, docs update or chore gets its own local commit as soon as it works.
   - Use Conventional Commits with a scope naming the package or app: `feat(fit-engine): add room-to-grow ease`, `fix(web): reject expired pickup codes`, `test(measure): synthetic side-mask widths`, `refactor(db): extract reservation repository`, `docs(repo): demo script`, `chore(repo): pin next version`.
   - Before each commit, run lint, typecheck and the tests for the touched workspace. Don't commit red code. In TDD, a failing test is committed together with the code that makes it pass.
   - Fixes from the phase review pass are committed as `fix(...)` or `refactor(...)`.
   - When the full phase gate passes, make a final marker commit: `chore(phase-N): gate passed` (allow-empty if nothing changed).
   - If uncommitted work from before this rule is in the tree when you resume, commit it in logical groups first.
   - No co-author or "Generated with" lines. **Never push.**
6. Blockers: try up to 3 distinct approaches. If still blocked, apply the documented fallback (see Fallbacks), write the details to `.claude/PRPs/plans/BLOCKERS.md`, and continue. Never stop to ask the user.
7. Never: push, deploy, create cloud accounts, spend money, use paid APIs, touch files outside this project folder (Docker Desktop startup is allowed), or commit secrets (`.env*` except `.env.example`).
8. Before adding a dependency, check its latest version with `npm view <pkg> version` and pin an exact version. Prefer well-maintained packages.
9. Keep files small (200-400 lines typical, 800 max), use immutable updates, validate input with Zod at every boundary, and leave no `console.log` in app code (use the pino logger).
10. After the final phase, write the handoff summary in `PROGRESS.md` (see Phase 10).

### Fallbacks

| Problem | Fallback |
|---|---|
| Docker Desktop won't start within 3 minutes | `DB_DRIVER=pglite` (file-backed PGlite at `.data/pglite`) for dev. Tests always use PGlite anyway |
| Better Auth integration breaks | Own session auth: `@node-rs/argon2` hashing, `session` table, httpOnly secure cookie, same role model |
| MediaPipe model download blocked | Ship manual entry as the primary path, show camera mode as "unavailable", log in BLOCKERS |
| next-intl incompatible with the installed Next.js | Simple typed dictionary loader (`lib/i18n.ts`) keyed by cookie locale |
| pg-boss incompatible | `setInterval`-based worker loop with `SELECT ... FOR UPDATE SKIP LOCKED` |
| A Playwright browser can't install | Run e2e against Chromium only. If none works, log it and rely on integration tests |

## Repository Layout

```
code-for-humanity/
  apps/
    web/                 Next.js App Router (UI + server actions + route handlers)
    worker/              pg-boss job runner
  packages/
    shared/              zod schemas, units, enums, types
    fit-engine/          pure TS fit scoring + explanations
    measure/             pure geometry: landmarks + masks -> measurements
    db/                  drizzle schema, migrations, seed, repositories, pglite/pg drivers
  e2e/                   playwright specs
  scripts/               fetch-models.mjs, dev helpers
  docs/                  demo script, devpost draft, deploy guide, screenshots
  docker-compose.yml     postgres:17 on 5433
  Dockerfile             web image
  .github/workflows/ci.yml
```

Tooling: npm workspaces, TypeScript strict, ESLint (flat config) + Prettier, Vitest (unit/integration), Playwright (e2e), tsx for scripts.

## Data Model (Drizzle, `packages/db/src/schema/*`)

- Better Auth tables: `user`, `session`, `account`, `verification`. `user` gets the extra fields `role` (`seeker | donor | hub_staff | admin`, default `seeker`) and `locale` (`en | fil`).
- `seeker_profiles`: `user_id` PK/FK, `age_band` (`under_13 | 13_17 | 18_24 | 25_plus`), `purpose` (`school | interview | work`), `is_minor`, `guardian_name`, `guardian_contact`, `guardian_consent_at`, `room_to_grow` (default true if minor), `preferred_hub_id`, timestamps.
- `consents`: `id`, `user_id`, `kind` (`privacy | measurement | guardian`), `version`, `granted_at`, `revoked_at`.
- `measurement_sets`: `id`, `user_id`, `method` (`camera | manual | mixed`), `ciphertext` (bytea), `iv`, `auth_tag`, `key_version`, `calibrated` bool, `created_at`. The newest row is the current set.
- `hubs`: `id`, `name`, `kind` (`school | community_center | barangay`), `address`, `city`, `lat`, `lng`, `hours`, `contact`, `active`.
- `hub_staff`: `hub_id`, `user_id` (PK both).
- `items`: `id`, `hub_id`, `category` (`polo | blouse | dress_shirt | tshirt | pants | skirt | blazer`), `audience` (`school_uniform | interview | workwear`), `school_name` null, `style` (`any | masculine | feminine`, a display label only), `size_label`, `sleeve` (`short | long | none`), `condition` (`like_new | good | fair`), `measurements` jsonb (flat cm, validated by the shared zod schema per category), `photo_key` null, `status` (`available | reserved | collected | withdrawn`), `donation_id` null, `intake_by`, `intake_at`, `notes`.
- `donations`: `id`, `donor_id`, `hub_id`, `description`, `est_items`, `status` (`pledged | received | cancelled`), `created_at`, `received_at`.
- `reservations`: `id`, `item_id`, `seeker_id`, `status` (`active | collected | expired | cancelled | no_show`), `pickup_code_hash`, `created_at`, `expires_at`, `collected_at`, `collected_by`. Partial unique index: one `active` reservation per item.
- `fit_feedback`: `reservation_id` PK, `result` (`fits | too_small | too_big | other`), `dims` jsonb, `comment`, `created_at`.
- `notifications`: `id`, `user_id`, `kind`, `payload` jsonb, `read_at`, `created_at`.
- `impact_settings`: `category` PK, `avg_weight_kg`, `avg_new_price_php` (labeled estimates, editable by admin).
- `audit_log`: `id`, `actor_id`, `action`, `entity`, `entity_id`, `meta` jsonb, `at`.
- `events`: `id`, `user_id` null, `name`, `props` jsonb, `at` (product metrics such as measure_started).

## Fit Rules v1 (starting values, `packages/fit-engine/src/rules/fit-rules.v1.ts`)

Body dimensions (cm): `height, chest, waist, hip, shoulder, arm, inseam`.

| Category | Garment dims (flat cm unless noted) | Scored as |
|---|---|---|
| polo, tshirt, blouse, dress_shirt | chest_flat, shoulder, sleeve (only when `sleeve=long`), body_length (displayed, not scored) | chest = 2 x chest_flat vs body chest |
| blazer | chest_flat, shoulder, sleeve | same |
| pants | waist_flat, hip_flat, inseam | waist/hip = 2 x flat |
| skirt | waist_flat, hip_flat, length (displayed) | waist/hip = 2 x flat |

Ease ranges (garment minus body, cm, regular fit):

| Dim | Ease min..max | Loose tol | Tight tol | Weight | Critical |
|---|---|---|---|---|---|
| chest (tops) | +6..+16 | 8 | 2 | 3 | yes |
| chest (blazer) | +8..+18 | 8 | 2 | 3 | yes |
| shoulder | -1..+3 | 4 | 2 | 2 | no |
| sleeve (vs arm) | -2..+3 | 4 | 2 | 1 | no |
| waist | 0..+4 | 6 | 2 | 3 | yes |
| hip | +2..+10 | 8 | 2 | 2 | yes |
| inseam | -3..+4 | 6 | 2 | 1.5 | no |

- Room to grow: +4 cm on circumference ranges, +2 cm on lengths.
- Measurement uncertainty u: each tolerance becomes tol + u.
- Score: 1 inside the range. Above it, `1 - d/looseTol`. Below it, `1 - d/tightTol`, floored at 0. If a critical dim falls below the range by more than its tight tolerance (+u), the item is excluded.
- Overall = weighted mean. Labels: `great >= 0.85`, `good >= 0.70`, `might >= 0.50`, else hidden.
- Explanations come from i18n keys per dim and state (`fits`, `loose_by`, `tight_by`, plus tips like "sleeves can be rolled", "pants can be hemmed").

## Measurement v1 (`packages/measure`)

Inputs: `landmarks` (33 x {x, y, z, visibility}, normalized), `mask` ({width, height, data: Float32Array 0..1}), `heightCm`.
Functions (all pure, unit-tested with synthetic masks):
- `checkPose(view, landmarks)` checks full body visible (nose, both ankles, visibility >= 0.6), whether the person is facing front (shoulder span ratio) or side (small shoulder span), and centering. It returns issue codes for voice guidance (`step_back`, `move_left`, `face_camera`, `turn_side`, `arms_out`).
- `pixelHeight(mask, landmarks)` measures from the top mask row to the heel landmarks.
- `rowWidth(mask, y)` gives the widest contiguous run around the body center line.
- `measureFront`, `measureSide`, `combine()` do the following. Chest row is at shoulder + 0.30 x (hip - shoulder). Waist is the narrowest row in the 0.55-0.85 band. Hip is the widest row in [hip - 0.05, hip + 0.15] x torso. Circumference = ramanujan(w/2, d/2) x CLOTHING_CORRECTION (0.97). Shoulder = front mask width at the shoulder row. Arm = shoulder -> elbow -> wrist polyline. Inseam = crotch gap top -> heel.
- Every output is `{ value, uncertainty, source: 'camera' }`. Default uncertainty is 3 cm for circumferences and 2 cm for lengths, with `calibrated: false`.
- All constants go in `src/constants.ts` with a `CALIBRATION_TODO` comment.

## Phase 0: Unattended setup
- [x] Verify Node/npm. Start Docker Desktop (`Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"`) and poll `docker info` for up to 3 minutes, otherwise use the PGlite fallback
- [x] Root `package.json` (workspaces, scripts: dev, build, lint, typecheck, test, test:e2e, db:generate, db:migrate, db:seed, format), `.gitignore`, `.editorconfig`, `.nvmrc`, `.env.example`, Prettier, ESLint flat config, `tsconfig.base.json` (strict)
- [x] `docker-compose.yml` (postgres:17, port 5433, named volume, healthcheck)
- [x] `.github/workflows/ci.yml` (install, lint, typecheck, test, build, e2e with a Postgres service)
- [x] `PROGRESS.md` and `BLOCKERS.md` created
- **Gate**: `npm install` succeeds, and `npm run lint` passes on the empty workspace

## Phase 1: Foundation
- [x] `packages/shared`: enums, unit helpers (cm/in), zod schemas for body measurements and per-category garment measurements, with tests
- [x] `packages/db`: drizzle config, full schema above, migrations, `createDb()` choosing pg or PGlite by `DB_DRIVER`, test helper that spins up PGlite and runs migrations, repository functions per aggregate
- [x] `apps/web`: Next.js (App Router, TS strict, Tailwind, shadcn/ui init), next-intl with `en` + `fil`, base layout (skip link, landmarks, mobile-first), pino logger, security headers + CSP in `next.config`, `/api/health` (DB ping)
- [x] Design tokens: accessible palette (AA contrast), 44px touch targets, system font stack
- **Gate**: standard gate, plus an integration test that migrates PGlite and runs a repository round-trip

## Phase 2: Fit engine (TDD)
- [x] Tests first for: in-range, loose, tight, critical exclusion, uncertainty widening, room to grow, long vs short sleeve, label thresholds, explanation keys, ranking order
- [x] Implement `scoreItem(body, item, options)` -> `{ score, label, dims[], excluded, tips[] }` and `rankItems()`
- [x] Rules in versioned config, exported `RULES_VERSION = 'v1'`
- **Gate**: standard gate, plus coverage >= 90% for this package

## Phase 3: Measurement math (TDD)
- [x] Synthetic mask and landmark fixtures (rectangles, ellipses, a simple human-shaped mask)
- [x] Tests first for `checkPose`, `pixelHeight`, `rowWidth`, the ramanujan formula (circle check), front/side measurement, and `combine`, with known expected values
- [x] Implement per the "Measurement v1" section
- **Gate**: standard gate, plus coverage >= 90% for this package

## Phase 4: Auth, roles, consent
- [x] Better Auth (email + password) with Drizzle adapter, `role` + `locale` fields, `getSession()` server helper, `requireRole()` guard used in every server action and route handler
- [x] Sign-up (seeker or donor), sign-in, sign-out. Staff and admin are created only by an admin or the seed
- [x] Seeker onboarding: age band, purpose, minor -> guardian name, contact and consent checkbox. Privacy + measurement consent with a version
- [x] Privacy page: JSON export of own data (measurements decrypted for the owner only), delete account (cascades, keeps anonymized audit rows)
- [x] Rate limit on auth endpoints (Postgres-backed fixed window)
- [x] Audit log helper `audit(actor, action, entity, id, meta)`
- **E2E**: `auth.spec.ts` (sign up seeker, onboarding minor flow, sign out/in, role guard blocks /hub for a seeker)
- **Gate**: standard gate + e2e + security-reviewer

## Phase 5: Hubs & inventory
- [x] Admin: CRUD hubs, assign hub staff (create staff accounts)
- [x] Staff intake wizard: category -> guided flat-measurement steps with an inline SVG diagram per dimension -> condition, size label, audience, school name, sleeve -> optional photo -> review -> save
- [x] Photo upload: storage adapter (`local` writes to `.data/uploads`, `s3` via the AWS SDK when env is set). `sharp`: strip EXIF, max 1200px, webp. Validate MIME type and size (<= 5 MB)
- [x] Inventory list with filters, item edit, withdraw
- [x] Donor pledge form (choose hub, describe items). Staff marks a pledge received and links intake items to it
- **E2E**: `hub-intake.spec.ts` (staff intakes a polo with measurements, sees it in inventory), `donor.spec.ts`
- **Gate**: standard gate + e2e + security-reviewer

## Phase 6: Measurement UI
- [x] `scripts/fetch-models.mjs` downloads the pose_landmarker_lite `.task` file into `apps/web/public/models/` (resolve the current official URL from the MediaPipe docs, log its size). Copy the tasks-vision wasm into `public/mediapipe/`. Wire into `postinstall`/`predev`/`prebuild`
- [x] `/me/measure` wizard (client): intro + privacy promise -> height input -> front capture (live camera, pose check loop, voice prompts via SpeechSynthesis in the current locale, auto-capture when the pose is stable for 1.5 s, or a manual button) -> side capture -> processing -> review screen with ranges and editable values (tape-measure guide per dim) -> save
- [x] Photo-from-gallery option, processed locally the same way
- [x] Pose detector behind a `PoseDetector` interface with a test double injected via a query flag only in non-production builds (for e2e)
- [x] Manual entry page with diagrams
- [x] Server action `saveMeasurements` validates with zod, encrypts with AES-256-GCM (`MEASUREMENT_KEY_V1`, base64 32 bytes), and stores the ciphertext
- [x] Guarantee: image data is never sent. Canvas and ImageBitmap stay in memory and are released after processing
- **E2E**: `measure.spec.ts` (fake detector -> review -> save -> values shown), `privacy-no-upload.spec.ts` (record all network requests during measurement and assert none carry image payloads or the `image/*` content type)
- **Gate**: standard gate + e2e + security-reviewer + a11y-architect

## Phase 7: Matching & reservations
- [x] Matches page: categories tabs, fit label badges, explanation lines, filters (audience, hub), empty state with a "measure first" CTA
- [x] Item detail: photo, condition, hub info, per-dim fit explanation
- [x] Reserve: transaction with row lock and partial unique index. Max 3 active reservations per seeker. Expires in 72 h. Generates a 6-character code (no ambiguous characters) and stores its hash. Shows the code + QR (qrcode lib) on a reservations page
- [x] Lazy expiry: queries treat `expires_at < now()` as expired. A cleanup function frees items
- [x] Staff pickup: enter or scan code -> verify hash -> mark collected (item collected, reservation collected, audit, notification)
- [x] Post-pickup feedback prompt ("Did it fit?") -> `fit_feedback`
- [x] Cancel reservation. No-show marking by staff
- **E2E**: `reserve-pickup.spec.ts` (seeker with measurements sees a match, reserves, staff collects with the code, seeker gives feedback), plus a concurrency integration test (two reservations racing for one item -> one wins)
- **Gate**: standard gate + e2e + security-reviewer + a11y-architect + database-reviewer

## Phase 8: Impact, admin, worker
- [x] Impact service: items reused, kg diverted (estimate), PHP saved (estimate), fit success rate, reservation conversion, by hub and period
- [x] Admin dashboard with charts (use the ECC `dataviz` guidance, accessible colors, data table fallback). Public `/impact` page with headline numbers marked "estimates" and "demo data" when seeded
- [x] Admin: impact settings editor, audit log viewer (paginated), staff management
- [x] `apps/worker` (pg-boss): `expire-reservations` (every 10 min), `pickup-reminder` (in-app notification 12 h before expiry), `impact-snapshot` (daily). Graceful shutdown
- [x] Notifications bell (in-app)
- [x] `/api/cron/expire` protected by `CRON_SECRET`, for hosts without a worker
- **E2E**: `admin-impact.spec.ts`
- **Gate**: standard gate + e2e

## Phase 9: Hardening
- [x] Run the `security-review` skill and the `security-reviewer` agent across the repo. Check authz on every action, IDOR, CSRF (server actions), CSP, rate limits, upload validation, secrets, and that measurement data never reaches staff or donor views
- [x] Accessibility audit (`a11y-architect` + `accessibility` skill): keyboard paths, focus, labels, contrast, screen reader text for the camera steps, reduced motion
- [x] Performance: measure-page bundle split (MediaPipe loaded lazily), images optimized, Lighthouse-style check with Playwright, server query indexes
- [x] Full e2e suite green. `silent-failure-hunter` + `pr-test-analyzer` agents on critical modules
- [x] Error boundaries and friendly error pages (en/fil)
- **Gate**: standard gate + the full e2e suite

## Phase 10: Demo readiness
- [x] Seed (`npm run db:seed`): 3 fictional hubs labeled "(demo)", around 150 items with realistic measurement distributions per size label, demo accounts for each role (passwords listed in the README, clearly marked demo-only), about 40 historical reservations + feedback so the dashboards have data
- [x] `README.md`: what it is, architecture diagram (mermaid), quick start (docker compose up, npm i, migrate, seed, dev), env vars, scripts, privacy design, testing
- [x] `docs/demo-video-script.md`: a 3:00 storyboard with timestamps (problem 0:00-0:25, seeker measures 0:25-1:10, matches + explanation 1:10-1:40, reserve + pickup 1:40-2:15, impact dashboard 2:15-2:40, privacy + architecture 2:40-3:00) and a voice-over script in English
- [x] `docs/devpost-submission.md`: inspiration, what it does, how we built it, challenges, accomplishments, what we learned, what's next, built-with list
- [x] `docs/deploy.md`: Vercel + Neon + Cloudflare R2 path, and a Docker (Render/Fly) path, listing the env vars. The user does this step
- [x] `docs/calibration.md`: protocol for the tape-vs-camera session with 5-10 volunteers and how to update the constants
- [x] Playwright script capturing screenshots of the key screens into `docs/screenshots/`
- [x] Final `PROGRESS.md` handoff: what's done, test results, known limitations, and the user's to-do list (record the video, deploy, calibration session, check the Devpost deadline)
- **Gate**: a fresh clone path works (`npm ci`, migrate, seed, build), and the full test suite is green
