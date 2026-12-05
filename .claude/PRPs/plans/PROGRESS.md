# SukatShare Progress Log

Read this first when resuming. Newest entry at the bottom. Each entry: phase, status, decisions, review findings (MEDIUM/LOW), next step.

## Environment (recorded Phase 0, 2026-12-05)
- Node v26.5.0, npm 12.2.0, git 2.55, Windows 11, Docker 29.6.2 (Docker Desktop lives at `%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe`, not Program Files).
- npm 12 blocks dependency install scripts unless listed in root `package.json` `allowScripts` (pinned per version). Approve with `npm install-scripts approve <pkg>`.

## Phase 0: Unattended setup (done)
Decisions:
- **TypeScript 6.0.3, not 7.0.2 (latest).** typescript-eslint 8.74 peer range is `<6.1.0`; TS 7 is the native port and lint tooling does not support it yet.
- **ESLint 9.39.5, not 10.** `eslint-plugin-jsx-a11y` 6.10.2 peer range stops at ESLint 9 and is needed for the a11y gate.
- Docker Desktop started fine, so dev uses `DB_DRIVER=pg` on port 5433. Tests use PGlite.
- Root Vitest uses `projects: ['packages/*', 'apps/*']` so `npm test` runs all workspaces.
- Playwright: single `mobile-chromium` project (Pixel 7), port 3100. The webServer gets wired in Phase 4 when e2e starts.
- `CLAUDE.md` is in `.prettierignore` so the user's file is never reformatted.
- Review agents were not run for Phase 0: config-only, and the Phase 0 gate is install + lint.

Gate: `npm install` OK (0 vulnerabilities), `npm run lint` OK.
Next: Phase 1 (shared, db, web shell).

## Phase 1: Foundation (done)
Built: `packages/shared` (enums, units, Zod schemas incl. range-checked measurement payload), `packages/db` (19-table Drizzle schema, single `0000_init` migration, pg/PGlite `createDb()`, `@sukatshare/db/migrate`, `@sukatshare/db/testing` PGlite helper, hubs/items/audit repos), `apps/web` (Next 16 App Router, Tailwind 4 tokens, next-intl cookie locale en/fil, nonce CSP in `src/proxy.ts`, security headers, pino logger, `/api/health`).

Decisions:
- **No `.env*` files are created or read by the agent.** A permission deny rule blocks it, which is correct. Tests use PGlite, the app reads env lazily, and e2e passes test-only values through Playwright `webServer.env`. **User to-do:** `cp .env.example .env` (and `apps/web/.env.local`) and fill secrets before `npm run dev`.
- shadcn/ui CLI is interactive, so its pattern was hand-written (cva + tailwind-merge + Radix Slot) in `apps/web/src/components/ui`.
- Next 16 uses `proxy.ts` (renamed middleware). CSP: per-request script nonce + `strict-dynamic` + `wasm-unsafe-eval` (MediaPipe); `style-src 'unsafe-inline'` because React style attributes need it. Every page is dynamic because of the nonce.
- The migrator lives in its own entry (`@sukatshare/db/migrate`) because Turbopack tries to bundle `new URL('../drizzle', import.meta.url)`.
- `DbHandle` is a discriminated union (`native` typed per driver) and `db` is the shared `PgDatabase` supertype for repos. No casts.
- Item repo is hub-scoped (`HubScope = {hubIds} | 'all'`, empty scope fails closed). Status changes only through dedicated functions. Garment dims re-validated in the repo.
- `reservations.item_id` is ON DELETE RESTRICT (keeps impact history). Items are soft-removed (`withdrawn`).
- `db:seed` scripts removed until Phase 10.

Review (code-reviewer, typescript-reviewer, database-reviewer): no CRITICAL. HIGH fixed: reservation cascade -> restrict, fail-open item scoping. MEDIUM fixed: payload range validation, pg pool error listener + timeouts, cached rejected DB promise, lint plugins (a11y/hooks/next) wired, 15 CHECK constraints (minor/age band, guardian fields when minor, AES-GCM iv/tag length, lat/lng, collected consistency, expiry > created...), FK/lookup indexes, partial matching index, unsafe casts removed, locale action validated with Zod.

Carried forward (must be done in the named phase):
- **Phase 7 (HIGH from DB review): lazy expiry correctness.** The reserve transaction first runs `UPDATE reservations SET status='expired' WHERE item_id=$1 AND status='active' AND expires_at<=now()` and releases the item. Matching treats an item as available when `status='available'` OR it has only expired active reservations (or the cleanup runs before matching). Max-3: lock the seeker row (`FOR UPDATE`), count active unexpired, lock order item -> seeker.
- **Phase 7:** pickup code stored as HMAC-SHA256 with a server secret (not plain SHA-256; 31^6 is brute-forceable). Compare in constant time.
- **Phase 4:** account deletion cancels active reservations and releases items, nulls `fit_feedback.comment`, replaces `audit_log.actor_id`/`entity_id` for the user with an anonymized token, keeps consent rows anonymized.
- Open LOW: guardian name/contact stored plaintext (never shown to staff/donors; consider encrypting); `listItems` uses OFFSET (fine at hackathon scale); `measurement_sets` newest-row tie on same-transaction inserts (only one insert per save); `items`/`reservations` lack `updated_at`; i18n messages are untyped (parity test covers keys/placeholders).

Gate: lint OK, typecheck OK, `npm test` 61 passed (shared 22, db 6, web 6, fit-engine 27 already present), build OK, migrations OK on Postgres 17 and PGlite, prod smoke test: `/api/health` ok, CSP nonce on all scripts, fil cookie renders Filipino.
Next: Phase 2 review + commit (fit-engine already implemented test-first, 100% lines / 98% branches).

## Phase 2: Fit engine (done)
Built `packages/fit-engine`: `scoreItem(body, item, {roomToGrow, uncertainty})` -> `{score, label, excluded, dims[], tips[]}`, `rankItems()`, `labelFor()`, rules in `src/rules/fit-rules.v1.ts` (`RULES_VERSION = 'v1'`, frozen).

Decisions / deviations from the plan text:
- Explanation keys are `fit.<dim>.<fits|loose|tight>` (typed as `FitMessageKey`), interpolated with `{cm}` = `delta`. The plan said `loose_by`/`tight_by`; the shorter state names are used everywhere instead.
- Tips: `room_to_grow`, `roll_sleeves`, `hem_pants`, plus `use_belt` (loose waist) as an extra.
- A missing or non-finite **critical** garment dim makes the item excluded (fail closed); a missing non-critical dim is skipped. Non-finite uncertainty counts as 0. Range edges use a 1e-9 epsilon.
- Ranking drops `hidden` labels (score < 0.5) and excluded items; ties sort by id with plain string comparison (locale-independent).

Review (code-reviewer: APPROVE; typescript-reviewer: 2 HIGH). Fixed: HIGH loose `measurements` type (now `Partial<Record<GarmentDim, number>>`), HIGH missing critical dim scoring high; MEDIUM NaN fail-open, float edge, non-exhaustive category switch, mutable result types, localeCompare. Test gaps closed (arm uncertainty for sleeves, exclusion boundary, hip exclusion, inseam weight, other top categories, room-to-grow + uncertainty).
Open LOW: none significant.

Gate: lint, typecheck, tests (38 fit-engine), build OK. Coverage: 97.8% stmts, 96.8% branches, 100% funcs, 97.2% lines (only the unreachable exhaustive default is uncovered).

## Phase 3: Measurement math (done)
Built `packages/measure` (pure, browser-safe): `checkPose(view, landmarks, aspect)`, `measureFront`, `measureSide`, `toMeasurementPayload` (the plan's `combine()`), `MeasureError` with codes `invalid_input | missing_landmark | no_body | bad_rows | no_leg_gap | implausible`. Constants in `src/constants.ts`, all marked CALIBRATION_TODO. Synthetic 200x400 front/side fixtures in `src/fixtures/synthetic.ts`.

Decisions / additions beyond the plan text:
- Masks are cleaned before measuring: binarized and per-row background gaps <= 1.5% of the width are filled (segmentation holes). The arm/torso gap and the leg gap stay open.
- Mask top = first row with a run >= max(3 px, 1% width), so stray noise pixels do not set the scale.
- Band searches skip empty rows; crotch = first centre-column gap lasting 3 rows; heel row clamped to the image.
- Plausibility: any torso row wider than 2x the landmark shoulder span -> `implausible` (arms merged). `toMeasurementPayload` validates with the shared schema and throws `implausible` on out-of-range values.
- Pose issues: `step_back` (now also heels and head margin), `move_left`/`move_right`, `face_camera`, `turn_side`, `arms_out` (needs elbows/wrists visible, wrists >= 1.35 shoulder half-spans out and below the shoulders, so no T-pose), plus new `feet_apart` (needed for the crotch gap). `aspect` (width/height) is a required argument.
- Package exports only the public API (no internals).

Review (code-reviewer: 3 HIGH; typescript-reviewer: 0 HIGH). Fixed: HIGH holes/noise breaking widths, HIGH stray pixel setting scale, HIGH weak arms-out check; MEDIUM crotch detection, heels unvalidated, arm visibility, no sanity gate, non-null assertions, RangeError vs MeasureError, combine output unvalidated, mask size unchecked, wide export surface.
Open LOW: side-view rows are placed relative to the side mask top (not side landmarks); side centre comes from hip landmarks with no centroid fallback; arms are averaged without a left/right disagreement check. Revisit after the calibration session.

Gate: lint, typecheck, tests (126 total, 54 measure), build OK. Coverage: 98.5% stmts, 95.7% branches, 100% funcs, 99.4% lines.

## Phase 4: Auth, roles, consent (done)
- Better Auth 1.7.29 with the Drizzle adapter, email + password (10-128 chars), 7-day sessions, `role`/`locale` as `input: false` additional fields (clients cannot self-assign roles). `getSession` (React cache, reads role fresh from DB), `requireUser`, `requireRole` (redirect) and `authorizeRequest` (401/403 JSON) in `apps/web/src/server/session.ts`.
- Sign-up (seeker or donor), sign-in, sign-out as server actions. Staff/admin can only be created by an admin or the seed.
- Onboarding: age band, purpose, guardian name/contact/consent for minors, privacy + measurement consent rows with `CONSENT_VERSION`. Runs once (insert-only; the page and action redirect seekers who already have a profile).
- Privacy page: JSON export (owner-only measurement decryption, no password/pickup hashes, `no-store`), delete account (typed-email confirmation; transaction cancels active reservations and frees items, nulls feedback comments, re-keys audit rows to `deleted:<uuid>`, cascades the rest).
- Rate limits: Postgres fixed window (`rate_limits`, atomic upsert). Server actions enforce sign-up per IP/hour and sign-in per email + per IP/minute.
- Measurement crypto: AES-256-GCM, 12-byte IV, 16-byte tag pinned on decrypt, user id as AAD, versioned keys (`MEASUREMENT_KEY_V1`).
- E2E infra: `npm run test:e2e` resets `sukatshare_e2e` (guarded: name must end in `_e2e`, differ from admin DB, local host unless CI) then runs Playwright against `next start` on :3100 with test-only env passed via `webServer.env` (no .env files). `e2e/auth.spec.ts`: 7 tests green.
- Gate: lint, typecheck, 155 unit/integration tests, build, e2e all pass.

**Decisions / deviations**
- Only `GET /api/auth/get-session` and `POST /api/auth/sign-out` are exposed over HTTP (allowlist in the catch-all route). Sign-in/up go through server actions so the per-email limiter cannot be bypassed via Better Auth's raw endpoints (all three reviewers flagged this HIGH).
- `TRUST_PROXY=1` uses the **rightmost** X-Forwarded-For entry (validated with `net.isIP`); default `0` puts all clients in one `direct` bucket. Deployments behind a proxy must set `TRUST_PROXY=1`.
- Consents are not retained after account deletion (FK cascade). Audit rows are retained, anonymized. The PRD only requires anonymized audit rows.
- Sign-up returns "email already registered" (accepted enumeration trade-off, protected by the per-IP limit); sign-in is generic.
- Pino `err` serializer (`lib/safe-err.ts`) strips SQL params and caps messages so driver errors can't leak emails/hashes.
- Donor role is set right after sign-up; if that fails the user sees `roleFailed` instead of a 500.

**Review findings (fixed)**: HIGH raw-endpoint rate-limit bypass; HIGH spoofable leftmost XFF; HIGH non-atomic donor role (now handled); MEDIUM onboarding re-run dropping guardian data / duplicating consents; MEDIUM reset-e2e could drop the dev DB; MEDIUM PII in error logs; MEDIUM FormAlert not re-focusing on repeat errors; MEDIUM checkboxes cleared after a validation error; MEDIUM superRefine skipped (guardian errors hidden) when consents missing; MEDIUM non-key zod messages rendered as missing i18n keys; LOW GCM tag length; LOW non-null assertions; LOW 422 mapped to emailTaken.

**Open (MEDIUM/LOW, carried forward)**
- Phase 8: pg-boss job to purge old `rate_limits` rows; cap key length.
- Phase 9: require password re-entry (or fresh session) for account deletion; rate-limit export and delete; guard against deleting the last admin; scrub `donations.description` on deletion; production check rejecting weak/test secrets; consider CAPTCHA/progressive delay for per-email lockout; signOut failure handling; export per-row decryption failure handling; `/?deleted=1` confirmation banner; link privacy terms in the consent label; unit tests for actions/session guards; `SubmitButton` uses `disabled` while pending (consider `aria-disabled`).
- `/me` links to pages from Phases 5-7 (measure, matches, reservations, donate); they land in those phases.
- Guardian consent is a self-attested checkbox; human verification by a hub is a roadmap item.

## Phase 5: Hubs & inventory (done)
- Admin: hub CRUD (`/admin/hubs`, `/admin/hubs/new`, `/admin/hubs/[id]`), create staff accounts (Better Auth `$context.internalAdapter.createUser` + `linkAccount`, like its admin plugin, so the admin is never signed in as the new user; compensating delete if a later step fails), remove staff.
- Staff intake wizard (`/hub/intake`): category + sleeves -> guided flat measurements with an inline SVG diagram and how-to per dimension -> condition, size label, audience, cut, school name, donor pledge link, notes -> optional photo -> review (edit links per section) -> save. Step heading takes focus on each step; server errors jump to the first step with an error.
- Photos: `processPhoto` (sharp) checks size <= 5 MB, declared MIME and decoded format (JPEG/PNG/WebP), 24 MP decode cap, auto-rotate, strips all metadata, longest edge <= 1200 px, WebP q80. Storage adapter: `local` (`UPLOAD_DIR`, write-once) or `s3` (AWS SDK loaded lazily, S3-compatible endpoints). Keys are server-generated `<uuid>.webp`, validated in every driver and the `/api/photos/[key]` route (nosniff, CSP none, CORP same-origin, immutable cache). Client-side 5 MB/type check avoids hitting the 6 MB server-action body limit.
- Inventory list with status/category/hub filters (GET form), item page with photo + measurements, edit (category fixed; only `available`/`withdrawn` items are editable, enforced in SQL), withdraw (with a confirmation step).
- Donor pledge form (`/donate`, active hubs only, 20/day limit) + my pledges with cancel. Staff `/hub/donations` marks pledges received; intake can link items to pledged or recently received donations (same hub only).
- Hub scope: admins `'all'`, staff their assigned hubs, everyone else empty (fails closed in SQL).
- E2E: `hub-intake.spec.ts` (admin creates hub + staff, staff intakes a polo with measurements and a photo, sees it in inventory, edits, withdraws, oversize photo rejected), `donor.spec.ts` (pledge, staff marks received, pledge offered at intake). 10/10 e2e green; 174 unit/integration tests.

**Decisions / deviations**
- Bottoms (pants, skirt) always store `sleeve='none'`; the sleeve choice is only shown for tops and blazers.
- Garment photos are treated as non-sensitive public data (staff are told not to include people), so the photo route is unauthenticated with long-lived caching. Keys are unguessable UUIDs.
- Rate limits: 120 item saves/hour per staff member (photo processing is CPU-heavy), 30 staff creations/hour per admin, 20 pledges/day per donor.
- Server-action body limit raised to 6 MB globally (Next has no per-action limit).
- e2e promotes a fresh sign-up to admin with a direct SQL update in the e2e DB (`e2e/db.ts`), since admins are only created by the seed (Phase 10).

**Review findings (fixed)**: HIGH oversize photos (>6 MB) failing at the body limit with no friendly error; HIGH non-atomic staff creation; HIGH orphaned/deleted photo when the item update returned nothing; HIGH storage failures surfacing as 500s; HIGH edits allowed on reserved/collected items and client-supplied category on edit; MEDIUM sleeve offered for bottoms (unrenderable `dim_sleeve` error); MEDIUM duplicate input ids between hub and staff forms (found by e2e); MEDIUM no rate limit on uploads/staff creation; MEDIUM sharp decode memory (24 MP cap, cache off, concurrency 2); MEDIUM hub create/update and pledge errors as raw 500s; MEDIUM S3 import promise cached on failure; MEDIUM empty `STORAGE_DRIVER`; MEDIUM intake pledge list growing forever; MEDIUM file input cleared silently after a server error (now a re-select note); MEDIUM `step=0.5` rejecting valid cm values; LOW CORP header, withdraw confirmation, `localStorage` name shadowing, ErrnoException cast.

**Open (MEDIUM/LOW, carried forward)**
- Phase 9: force a password change for admin-created staff accounts; staff of inactive hubs can still work their inventory (decide); inventory list capped at 200 with no pagination note; removing staff leaves the `hub_staff` role (scope is already empty); unit tests for actions/S3 driver/`createStaffAccount`; axe check on the wizard; fil-locale e2e; extract wizard step panels (component ~150 lines).
- Deployment note: set `UPLOAD_DIR` to an absolute path outside `public/` for standalone builds.

## Phase 6: Measurement UI (done)
- `scripts/fetch-models.mjs` (run by web `predev`/`prebuild`) copies the `@mediapipe/tasks-vision@1.3.0` wasm into `public/mediapipe/` and downloads `pose_landmarker_lite.task` (float16, 5,777,746 bytes) into `public/models/`. Both are gitignored and self-hosted, so the CSP stays `connect-src 'self'`. A failed download is non-fatal (the camera path shows "not available" and manual entry still works).
- `/me/measure` wizard: intro + privacy promise -> height -> front camera -> side camera -> processing -> review (ranges, editable values, tape guide) -> encrypted save. `/me/measure/manual` is tape entry with diagrams. `/me/measurements` decrypts for the owner only.
- Camera: `facingMode: 'user'`, ~10 Hz pose checks, prompts shown in a polite live region and spoken (SpeechSynthesis, en-US/fil-PH) only after holding steady for 800 ms. Auto-capture is a visible and spoken 3-2-1 countdown with an on/off checkbox. The manual capture button only takes a frame with a good pose. Gallery photos (<= 15 MB) are decoded with `createImageBitmap`, sent through the same detector, then closed. Frames, masks and bitmaps stay in memory; nothing is drawn to a canvas or uploaded.
- Every camera step has Back and a link to manual entry. The camera stops on unmount, when the tab is hidden, and when the track ends. Denied and unavailable cameras get different messages.
- `saveMeasurementsAction`: seeker-only, zod `strictObject`, 30 saves/day, `calibrated` forced to false, method (camera/manual/mixed) derived on the server, AES-256-GCM sealed, audited (a failed audit does not fail a completed save).
- E2E: `measure.spec.ts` (fake detector -> review -> save -> values shown; manual entry; real model loads under CSP; staff/donor blocked), `privacy-no-upload.spec.ts` (every request same-origin, no image content types, no non-GET body >= 16 KB, no image magic bytes). 15/15 e2e, 185 unit/integration tests.

**Decisions / deviations**
- The fake detector needs both the runtime env `E2E_FAKE_DETECTOR=1` (set only in Playwright's `webServer.env`) and `?detector=fake`. The plan said "non-production builds", but e2e runs a production build, so a server-side runtime flag is used instead.
- Auto-capture is a 3 s announced countdown instead of a silent 1.5 s hold (a11y CRITICAL: a context change with no warning or control).
- Values the user edits on review, and tape entries, get `uncertainty 1.5` cm and `source: 'manual'`. Height has uncertainty 0.
- Stored sets are never marked calibrated until the calibration session (PRD open question).

**Review findings (fixed)**: CRITICAL silent auto-capture; HIGH camera stream leaked when unmounted while starting; HIGH unhandled `createImageBitmap` rejection; HIGH dead ends when the model failed (no Back or manual link); HIGH status/error text not announced and height error not focused; HIGH focus lost when the Start/Stop buttons swapped (now one toggle); HIGH prompt flooding/double speech (debounce, voice hint, voice off stops speech); HIGH FormAlert not re-announcing repeated errors on review/manual; MEDIUM `detectVideo` errors crashing the rAF loop; MEDIUM stale detection used by manual capture; MEDIUM countdown surviving a stall/hidden tab; MEDIUM no `ended` handler; MEDIUM live/gallery detection racing (camera stops first); MEDIUM audit failure reported as a save failure; MEDIUM manual links under 44 px; LOW step count not read with the heading; LOW NotAllowed vs other camera errors.

**Open (MEDIUM/LOW, carried forward)**
- Phase 10: pin the model URL + SHA-256 in `fetch-models.mjs` (re-hash cached files, cap size, fail in CI/production instead of soft-failing).
- Phase 9: prune older measurement sets (keep latest N) for data minimisation; refuse `E2E_FAKE_DETECTOR` when `NODE_ENV=production` and a deploy flag is set, and warn at startup; cross-dimension plausibility checks; read the segmentation mask only on capture (it is copied at ~10 Hz now); close the detector after leaving the camera steps; `/me/measurements` shows "empty" on a decrypt failure (show an error); body diagrams should be `aria-hidden` with tokens instead of hex; Save button uses `disabled` while pending; check fil-PH voice availability; component tests for the camera lifecycle; privacy e2e on the real MediaPipe path plus base64 markers and websocket checks.

## Phase 7: Matching & reservations (done)
- **Matches** (`/me/matches`): matchable items (available, or reserved with only overdue holds) in active hubs, ordered by intake date (deterministic, LIMIT 1000), then ranked by the fit engine with the seeker's uncertainty and room-to-grow.
  - The audience filter defaults to the onboarding purpose (school -> uniforms, interview -> interview, work -> workwear). There is also a hub filter and category links with counts.
  - Fit labels are text. Explanations come from the fit engine's message keys (new `fit` namespace).
  - Seekers with no measurements get a "measure first" screen.
- **Item page** (`/me/matches/[id]`): fit details, item details, hub address and hours, Reserve.
- **Reserve:** requires a completed seeker profile. Limited to 20/day. The repo transaction locks the item, then the seeker row (`FOR NO KEY UPDATE`). Max 3 active holds, 72 h each. The partial unique index is the backstop, and only that index's 23505 is mapped to "unavailable".
- **Pickup codes** are derived, not stored: `code = HMAC(PICKUP_CODE_SECRET, "code:"+reservationId)` mapped without bias onto the 31-character alphabet (6 characters). The DB keeps `HMAC(secret, "hash:"+code)`, so the seeker's page can always re-show the code and a DB leak alone reveals nothing. A QR code is drawn as SVG (`qrcode@1.5.4`).
- **Staff pickup** (`/hub/pickup`):
  - Lookup by code within the staff member's hubs. Hand-over re-verifies the code, never trusting the id alone.
  - Limits: 60 lookups per 10 min, plus 20 misses per hour (checked before the lookup with a new read-only `rateLimitRepo.isExhausted`).
  - Lookups and misses are audited without the code.
  - A waiting list shows active holds. No-show is offered only once a hold has ended, and it notifies the seeker.
- **Seeker actions:** cancel (20/day) and "Did it fit?" feedback (once, collected only, 30/day). All actions return form state, log DB errors and show localized messages. Audit failures never fail an action.
- **Accessibility:** a shared `Announcer` (persistent status region plus focus target) for actions whose control disappears. `ConfirmAction` disclosure with the item name for screen readers. The "Reserved!" banner takes focus. Focus returns to the code field after a hand-over. `SubmitButton` now uses `aria-disabled` (stays focusable) and announces its pending label.
- **Migration:** `0001_pickup_code_idx` adds a partial index on `pickup_code_hash` for active rows.
- **Tests:**
  - Unit/integration: 191 pass, including pickup-code unit tests, repo lifecycle tests, and the rate-limit peek test.
  - Real-Postgres race tests (`phase7.pg.test.ts`, run when `PG_RACE_URL` is set, also wired into CI), 4 cases: 8 seekers racing for one item, one seeker reserving 5 at once (expect 3 wins), cancel racing collect, expiry racing reserve.
  - E2E: 17/17, including `reserve-pickup.spec.ts`.
- `instrumentation.ts` validates the auth, measurement and pickup secrets at server start.

**Decisions / deviations**
- The plan said "generate a code and store its hash". Codes are derived from the reservation id instead, so the seeker can view the code at any time without storing it.
- **New required env var `PICKUP_CODE_SECRET`** (32+ characters, distinct from other secrets). It is set in the Playwright config and CI. I could not add it to `.env.example` (agent rule: never touch `.env*` files), so **the user must add it there**. Rotating it invalidates every active pickup code (documented here; key versioning is a roadmap item).
- No-show is staff-only and only after the hold ends. Overdue holds stay `active` until a no-show or the expiry sweep. `expireAllDue` exists, but the scheduled sweep is Phase 8 (pg-boss); matching treats overdue holds as free in the meantime.
- Excluded items (label "Probably won't fit") can still be opened and reserved by direct link. The seeker decides.

**Review findings (fixed)**:
- **HIGH:** expiry sweep had no batch-until-done helper; race test proved nothing on PGlite (now real Postgres); cancel/no-show/feedback lost focus and announced nothing; "Reserved!" banner not announced; a missing `PICKUP_CODE_SECRET` crashed the reservations page and actions; unhandled DB errors in actions.
- **MEDIUM:** pickup-code guessing (miss limiter), lookups not audited, no-show before expiry and without notification, reserve without a profile, missing pickup-code index, the `FOR UPDATE` user lock blocking FK checks (now `NO KEY UPDATE`), non-deterministic candidate truncation, `as never` cast, untyped `category`, card titles not headings, duplicate page titles, no h1 on the "gone" page, unnamed repeated buttons, tab counts read without a unit, result count not announced, submit button dropping focus.
- **LOW:** collect not guarding item status, a too-broad 23505 catch, `expireDue` counting query, unbounded code input, feedback errors on non-field paths, placeholder parity in plural messages.

**Open (MEDIUM/LOW, carried forward)**
- Phase 8: schedule `reservationsRepo.expireAllDue` in the worker (every 5-10 min); show notifications (`pickup.collected`, `reservation.no_show`); periodic reconcile of item status vs active holds.
- Phase 9: paginate matches (all ranked items render now); mask seeker names on the waiting list (full name only after a code lookup) since seekers may be minors; key versioning for `PICKUP_CODE_SECRET`; split `MatchesPage`/`ReservationsPage` into components and extract a shared item-title helper; `<time dateTime>` for dates; QR quiet zone of 4 modules plus `forced-color-adjust: none`; stretched-link cards for 44 px targets; feedback radios `aria-invalid`; clear stale pickup results when the code changes; a distinct "decrypt failed" hint; drizzle `notExists` instead of raw SQL in `matchableCondition`; e2e for cancel, the limit, cross-hub codes and a wrong-but-well-formed code; drop `?reserved` from the URL after focusing.

## Pause note (2026-12-05, resolved)
- User asked to pause after Phase 3. Phases 0-3 are committed.
- **Next: Phase 4 (Auth, roles, consent).** `better-auth@1.7.29` is already added to `apps/web/package.json` and installed (committed separately as a chore). Its docs/types are in `node_modules/better-auth` (exports: `.`, `./adapters/drizzle`, `./next-js`, `./plugins`, `./client`, `./crypto`). Schema tables `user/session/account/verification` (with `role`, `locale`) and `rate_limits` already exist.
- Phase 4 must also do the carried-forward account-deletion items from Phase 1 (cancel active reservations, null feedback comments, anonymize audit rows).
- Docker container `sukatshare-db` (Postgres 17, port 5433) was left running with the current migration applied.
- npm 12 quirk: `npm install <pkg> --workspace ...` crashes ("Cannot read properties of null (reading 'location')"). Edit the workspace `package.json` by hand and run a plain `npm install`.

## Phase 8: Impact, admin, worker (done)
Built:
- `@sukatshare/shared`: `impact.ts` (default estimates, `summarizeImpact`) and `notifications.ts` (`NOTIFICATION_KINDS`).
- db:
  - `impactRepo`: counts by category, hub and Manila month; one-window conversion; settings; snapshots; `isDemoData`.
  - `notificationsRepo`: list, unread count for known kinds, mark read, pickup reminders.
  - `jobs.ts`.
  - Migration `0002`: partial unique index, one pickup reminder per reservation.
- `apps/worker`: pg-boss 12.41.0, Asia/Manila crons (expire every 10 min, reminders every 15 min, daily snapshot at 01:00), graceful shutdown.
- `/api/cron/expire`:
  - POST only.
  - Bearer `CRON_SECRET`, minimum 32 characters, compared as SHA-256 digests with `timingSafeEqual`.
- `/admin` dashboard:
  - Period and hub filters, stat tiles.
  - Three single-series bar charts with table fallbacks, colour `#0d9488` (validated).
  - Reservations and feedback funnel.
- `/admin/impact-settings`: zod-validated decimals matching the column precision, audited with the new values.
- `/admin/audit`: keyset pages of 50; ids are bounded.
- Public `/impact`: aggregates only, `unstable_cache` with a 300 s TTL plus `updateTag` on save, estimate note, demo badge.
- `/me/notifications` and a header "Alerts" link with an unread count. The accessible name contains the visible text (WCAG 2.5.3).
- en/fil messages.
- e2e `admin-impact.spec.ts` (3 tests).

Gate (2026-12-05): lint, typecheck, vitest (203 passed, 4 skipped), build and e2e (20/20) all pass. Docker Desktop had stopped mid-session, so I restarted it.

Reviews: code-reviewer (no CRITICAL or HIGH) and typescript-reviewer.
- Fixed HIGH:
  - Duplicate pickup reminders when runners overlap: unique index plus `onConflictDoNothing`, deterministic batch order.
  - Unread badge stuck on unknown kinds: the count is filtered to known kinds, and the button is driven by the count.
- Fixed MEDIUM:
  - Uncached public page.
  - Label-in-name mismatch.
  - Unbounded audit `before`.
  - Unsafe casts on notifications and settings.
  - Weight precision and whitespace handling.
  - Cron length leak, weak minimum, GET.
- Fixed LOW: Manila month buckets, conversion window, audit meta.
- Open (Phase 9):
  - Header unread query runs on every signed-in render.
  - Worker retry options and `unhandledRejection` handler.
  - Typed snapshot payload.
  - No user feedback if mark-read fails.
  - Measurement events are not recorded (impact uses reservations and feedback).

User to-do: add `CRON_SECRET` (32+ characters) and `PICKUP_CODE_SECRET` to `.env.example` and to real environments. CI already uses test values.

## Phase 9: Hardening (done)
Audits:
- security-reviewer: no CRITICAL or HIGH. Measurements reach only the owner's pages and export; staff, donor and public views never select them.
- a11y-architect: 2 HIGH, 9 MEDIUM, 8 LOW.
- silent-failure-hunter: 2 HIGH.
- pr-test-analyzer: action-layer gaps.
- Performance: MediaPipe is already a dynamic-import chunk and indexes cover the hot paths.

Fixed HIGH:
- The measure wizard hung on a processing exception; it now shows the retake path.
- Donor sign-up was non-atomic; the role is retried, then the half-created account is removed.
- Announcer success messages were lost to focus moves; focus now goes to the message.
- Pickup hand-over: the result is carried in the code field hint, and the buttons have unique names.
- The measurement Save buttons used `disabled`; they are now `aria-disabled` with a live "Saving…" and a focused "saved" message.

Fixed MEDIUM and LOW:
- Measurements require the onboarding (consent) profile, in the action and on both measure pages.
- `deploy-guard.ts` with tests. When `DEPLOY_ENV=production` it refuses:
  - `E2E_FAKE_DETECTOR`;
  - test-shaped secrets;
  - a low-entropy `MEASUREMENT_KEY_V1`;
  - an unset `TRUST_PROXY`.
  The fake detector is also refused at runtime in that mode.
- Sign-in limits are per email+IP (tight), per email (loose) and per IP, so one stranger cannot lock a named user out.
- The hub waiting list masks seeker names ("Sam S."); the full name appears only after a code lookup.
- Export decrypts per row, so one unreadable set yields `{error:'undecryptable'}` instead of a failed export.
- Logging:
  - photo failures, with the cause returned from the now-pure `processPhoto`;
  - staff-account cleanup failures;
  - audit failures now include actor and entity;
  - `safeErr` keeps the cause code and constraint;
  - a misconfigured `CRON_SECRET` is warned;
  - Better Auth 5xx and rejected sign-ups are logged.
- Pickup tells staff with no hub ("noHubAssigned") instead of burning the miss budget.
- Error boundaries: `app/error.tsx` (en/fil, focused heading, reference code, retry) and a bilingual `global-error.tsx`.
- Accessibility:
  - links underlined at rest;
  - forced-colors: button borders, chart bars, and a QR with literal colours and a 4-module quiet zone;
  - 44 px targets (stretched card links, back links with an aria-hidden arrow);
  - notifications mark-read redirects to a focused result;
  - chart labels wrap.
- The public `/impact` page is back to `force-dynamic` (no DB at build time); the data is still cached for 5 minutes.

New tests:
- `pickup.test.ts`: code-only collect, cross-hub, no hub, input cap, miss limit.
- Cron `route.test.ts`.
- `deploy-guard.test.ts`.
- `mask-name.test.ts`.

Gate (2026-12-05): lint, typecheck, vitest (222 passed, 4 skipped), build and e2e (20/20) all pass.

Open (post-hackathon):
- Countdown speech plus live-region double announcement (offer voice off by default for screen readers).
- Intake wizard native validation bubbles.
- Audit actions are raw English codes in the fil UI.
- Worker retry and heartbeat.
- `removeStaffAction` feedback.
- Prune old measurement sets and expired `rate_limits` rows.
- Forced staff password reset.
- Key versioning for the pickup secret.
- Paginate matches.
- Coverage include for actions in the vitest config, plus export and measurement-action tests.
- `submitFeedback` duplicate result.
- The `phase7.pg` race tests run only with `PG_RACE_URL` (CI does this).

User to-do additions: set `DEPLOY_ENV=production` and `TRUST_PROXY` (0 or 1, depending on the proxy) in the real environment.

## Phase 10: Demo readiness (done)
Delivered:
- `npm run db:seed` (`apps/web/scripts/seed.ts`, data tables in `apps/web/src/seed/demo-data.ts` with tests). It creates:
  - 3 hubs labelled "(demo)";
  - 150 available items, with per-size measurement tables plus seeded jitter;
  - demo accounts for every role (password `sukatshare-demo`, or `DEMO_PASSWORD`);
  - 40 past reservations (34 collected, 6 expired) with fit feedback, backdated across Jul–Nov 2026;
  - one impact snapshot.
- Seed behaviour:
  - It runs in one transaction, so a failed run leaves nothing behind.
  - It does nothing if demo hubs already exist.
  - Collected history is written directly, because `collect()` correctly refuses holds that have already expired.
- `README.md`, plus these docs:
  - `docs/demo-video-script.md` (3:00 storyboard with voice-over);
  - `docs/devpost-submission.md`;
  - `docs/deploy.md` (Vercel + Neon + R2, and Docker on Render/Fly);
  - `docs/calibration.md`.
- `scripts/screenshots.mjs` captures 11 key screens (Pixel 7) into `docs/screenshots/`. They were captured from a seeded local build.

Decisions:
- Reviewer agents were not run for Phase 10. It adds docs plus a dev-only seed script, and I checked the seed by hand instead:
  - it ran on a fresh DB with the expected counts, and a second run is a no-op;
  - the seeded password verifies through Better Auth;
  - the dashboards render the data (see screenshots).
- The README and docs never name an env file. Variables are set in the shell or the host's settings.

Gate (2026-12-06): lint, typecheck, vitest (227 passed, 4 skipped), build and e2e (20/20) all pass. The fresh-DB path (migrate, seed, build, start) was checked against a throwaway database (`sukatshare_seedcheck`, safe to drop). `npm ci` was not re-run on a clean clone.

---

# HANDOFF (build complete, 2026-12-06)

## What's done
All 11 phases (0–10) are built, gated and committed locally (never pushed):
- **Fit engine and measurement math:** pure packages, TDD, 90%+ coverage.
- **Seekers:** auth with roles and consent (guardian consent for minors); on-device camera measurement (MediaPipe in the browser, photos never uploaded) plus manual entry, saved encrypted (AES-256-GCM, bound to the user id); fit-ranked matches with plain-language reasons; reservations with HMAC pickup codes and QR; fit feedback.
- **Hubs and donors:** hubs, guided garment intake with photo processing, donor pledges.
- **Pickup:** staff hand-over desk with a masked waiting list.
- **Admin:** impact dashboard plus the public `/impact` page, audit log, in-app notifications, pg-boss worker (and a cron route for hosts without a worker).
- **Hardening:** consent enforcement, deploy guard, error boundaries, a11y fixes, rate limits.
- **Demo readiness:** seed, README, docs, screenshots.

## Test results
- Vitest: 227 passed, 4 skipped. The skipped tests are the real-Postgres race tests, which run when `PG_RACE_URL` is set, as CI does.
- Playwright e2e: 20/20 on Pixel 7, including the "no image upload" privacy check.
- Lint (zero warnings), strict typecheck and production build are clean.

## Known limitations
- **Calibration has not been done.** Camera measurements use literature-based constants, and `calibrated` is forced to false, so the UI shows wider uncertainty. Run `docs/calibration.md` before claiming accuracy numbers.
- Open MEDIUM/LOW items are listed under Phase 9 "Open (post-hackathon)" above, for example pagination of matches, worker retry and heartbeat, and fil labels for audit actions.
- Impact kg and peso figures are estimates from admin-editable averages, and are labelled that way.
- Only English and Filipino are supported. The Filipino copy should be reviewed by a native speaker before launch.

## Your to-do list
1. **Check the Devpost deadline** and fill in `docs/devpost-submission.md` (team names, links).
2. **Record the demo video** following `docs/demo-video-script.md`. Start from `npm run db:seed` on a local DB; the demo accounts are in the README.
3. **Deploy** by following `docs/deploy.md`:
   - Set `DEPLOY_ENV=production` and `TRUST_PROXY` (0 or 1).
   - Generate fresh `BETTER_AUTH_SECRET`, `MEASUREMENT_KEY_V1`, `PICKUP_CODE_SECRET` and `CRON_SECRET` (32+ characters).
   - Add `PICKUP_CODE_SECRET` and `CRON_SECRET` to your env example file if they are missing.
   - **Never seed production.**
   - Create the first admin with the SQL step in the deploy guide.
4. **Run the calibration session** (5–10 volunteers, tape vs camera) and update the constants as described in `docs/calibration.md`.
5. Optional: drop the throwaway DB with `docker exec sukatshare-db dropdb -U sukatshare sukatshare_seedcheck`.
