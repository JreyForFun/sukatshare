# SukatShare

> Community clothing exchange that matches donated school uniforms and work clothes to the people who need them, using guided phone-based self-measurement.
> "Sukat" is Filipino for "measure / size".

## Problem Statement

Low-income students and job seekers in the Philippines need school uniforms, interview clothes, and workwear but often cannot afford new ones. Donated clothing exists, but recipients cannot tell whether a donated item will fit, so donation drives hand out the wrong sizes, recipients leave empty-handed, and usable clothing sits in storage or is thrown away. The cost is double: people who need clothing go without, and wearable garments become waste because of a measurement mismatch.

## Evidence

- DepEd made uniforms non-mandatory in public schools (DO 65 s.2010, reaffirmed for SY 2022-2023) explicitly because of the cost to families. Critics noted uniforms remain cheaper than a full casual wardrobe, so the clothing cost burden did not go away. ([Inquirer](https://newsinfo.inquirer.net/1629940/sara-duterte-uniforms-not-required-for-sy-2022-2023), [Manila Bulletin](https://mb.com.ph/2022/7/19/non-mandatory-uniform-rule-not-enough-to-help-students-says-youth-solon))
- In 2026 the Education Secretary noted that transport, uniforms, and fees continue to strain household budgets as DepEd expands subsidies for disadvantaged learners. ([SunStar](https://www.sunstar.com.ph/cebu/deped-subsidy-expansion-to-reach-24m-students))
- Philippine landfills receive a reported 267,111 tons of textile waste a year, and textile recycling rates are low. ([BusinessWorld](https://www.bworldonline.com/arts-and-leisure/2024/02/12/574867), [Enviliance](https://enviliance.com/regions/southeast-asia/ph/ph-waste/ph-waste-textile))
- Existing uniform exchanges (UK/AU: Uniformerly, Uniformd, council swap shops) offer listings with size labels or filters only. Council schemes state they "cannot guarantee" the right item is in stock. No exchange found matches items to a person's measurements. ([Uniformerly](https://www.uniformerly.co.uk), [Darlington](https://darlington.gov.uk/education-and-learning/school-years/support-for-parents-and-pupils/school-uniform-scheme))
- Measurement-based fit for uniforms is proven in retail (Virtusize on ITOCHU "School Lifestyle"), but only for buying new. ([Virtusize](https://www.virtusize.com/articles/new-partner-itochu-corporations-e-commerce-platform-school-lifestyle-launches-with-virtusize-a-leading-online-uniform-measurement-service-en))
- Assumption, needs validation: the share of donated clothing in PH that goes unused because of size mismatch. No Philippine figure was found. Validate with partner hub intake and pickup data.

## Proposed Solution

A web platform with four roles. Seekers (students, guardians, job seekers) take a guided two-photo self-measurement on their phone. Pose detection and segmentation run entirely in the browser, and only numbers are kept. Partner hubs (schools, community centers) measure donated garments at intake with a guided form. A transparent fit engine compares body measurements plus wearing ease against garment measurements and recommends items with a plain-language explanation ("chest fits well, sleeves 2 cm long"). Seekers reserve an item and collect it at the hub with a pickup code, then report whether it fit. That feedback closes the loop and measures the platform's real accuracy. We chose hub-measured garments over donor self-reporting (donors won't measure accurately) and on-device measurement over server-side vision (privacy for minors, no photo storage cost).

## Key Hypothesis

We believe measurement-based matching will get donated clothing onto people it actually fits, for low-income students and job seekers.
We'll know we're right when at least 80% of collected items are reported as "fits" by recipients and at least 70% of reservations are collected.

## What We're NOT Building

- Buying or selling, payments - this is a free exchange, and payments add regulatory and fraud surface.
- Shipping or delivery - pickup at partner hubs only. Logistics is a separate business.
- Native mobile apps or offline-first PWA storage - a mobile-first web app runs on any phone without install or device storage.
- Server-side processing of body photos - photos never leave the device. This is a privacy guarantee, not a deferred feature.
- Shoes and foot measurement - a different measurement method (foot plus reference object). Deferred to v2.
- SMS or email notifications - they need paid provider accounts. In-app notifications only for v1.
- AI chatbot - not needed. The fit engine is deterministic and explainable.

## Success Metrics

| Metric | Target | How Measured |
|--------|--------|--------------|
| Fit success rate (primary) | >= 80% of collected items reported "fits" | Post-pickup feedback form (`fit_feedback` table) |
| Reservation -> pickup conversion | >= 70% | reservations collected / reservations created |
| Items reused | Count shown live on impact dashboard | items with status `collected` |
| Estimated waste diverted | kg, shown as an estimate | collected items x per-category average weight (admin-configurable, labeled as estimate) |
| Time to first match | < 5 minutes from sign-up | timestamps: user created -> first match view |
| Measurement completion | >= 75% of seekers who start camera measurement finish it | client events: measure_started / measure_saved |

For the hackathon, these are computed on seeded demo data and labeled "demo data". Real targets need a pilot hub.

## Open Questions

- [ ] Camera measurement accuracy against a tape measure on real people. Needs a calibration session with 5-10 volunteers (user task after build). Ship with conservative tolerance until then.
- [ ] Hackathon submission deadline and judging criteria (check the Devpost page).
- [ ] Pilot hub partner (a school or barangay center). Needed for real metrics, not for the demo.
- [ ] Bikol and other regional languages. v1 ships English and Filipino.

---

## Users & Context

**Primary User: Seeker**
- **Who**: A public high school or college student, or the guardian of a younger student, from a low-income household. A secondary seeker is a first-time job seeker who needs interview clothes. Typically uses a shared or budget Android phone on mobile data.
- **Current behavior**: Buys second-hand (ukay-ukay) hoping for a fit, borrows from relatives, or goes without. Donation drives hand out by size label, which varies by brand, so items often don't fit.
- **Trigger**: Start of the school year, a growth spurt, or a job interview scheduled for next week.
- **Success state**: Collects a free item that fits, without wasted trips.

**Secondary User: Hub staff** - a school property custodian, guidance office staff, or barangay volunteer who receives donations, measures them at intake, and hands items over at pickup.

**Secondary User: Donor** - an alumni family, office, or parent with outgrown uniforms or work clothes who wants proof they were used.

**Admin** - the program coordinator who runs hubs, staff accounts, and impact reporting.

**Job to Be Done**
When the school year starts and my child has outgrown their uniform, I want to find a free uniform that will actually fit, so I can send them to school prepared without spending money we don't have.

**Non-Users**
Fashion resellers and thrift buyers (this is free and needs-based, with reservation limits that block hoarding), and people seeking high-end or brand items. Not a general marketplace.

---

## Solution Detail

### Core Capabilities (MoSCoW)

| Priority | Capability | Rationale |
|----------|------------|-----------|
| Must | Guided camera self-measurement (front + side photo, on-device) with manual tape entry fallback | Core innovation. Addresses self-measurement directly |
| Must | Fit engine with explainable per-dimension results and "room to grow" | The matching itself, and the trust it creates |
| Must | Hub garment intake with guided measurement form | Trusted garment data, no donor effort |
| Must | Matches, reservations, and pickup code with staff collection flow | Gets the item to the person |
| Must | Roles: seeker, donor, hub staff, admin. Minor and guardian consent | Safety for minors |
| Must | Privacy: photos never uploaded, measurements encrypted at rest, data export and delete | Sensitive body data of minors |
| Must | Impact dashboard (items reused, kg diverted estimate, fit success) | Required by the waste-reduction theme |
| Should | Post-pickup fit feedback feeding the fit-success metric | Validates the hypothesis |
| Should | Background worker: reservation expiry, reminders, impact snapshots | Operational reliability |
| Should | English + Filipino UI, voice guidance during measurement | Accessibility |
| Should | Donor drop-off pledges and "your donation was collected" impact | Donor retention |
| Could | Public impact page and hub map | Storytelling |
| Could | Fit-rule calibration from feedback (suggests ease adjustments to admin) | Learning loop |
| Won't | Payments, shipping, native apps, shoes, SMS/email | See "Not building" |

### MVP Scope

One city, one or more hubs, garment categories: tops (polo, blouse, dress shirt, t-shirt), pants, skirts, blazers/jackets. A seeker can measure, see ranked matches with explanations, reserve, and collect. Staff can intake and hand over. An admin sees impact.

### User Flow (critical path)

1. Seeker signs up -> profile (age band, purpose) -> consent (guardian consent if under 18).
2. Measure: enter height -> front photo (voice-guided pose check) -> side photo -> review numbers (edit with tape guide) -> save numbers only.
3. Matches: ranked list by category with fit label and explanation -> reserve (max 3 active, 72 h hold).
4. Pickup: show code/QR at hub -> staff verifies -> item marked collected.
5. Feedback: "Did it fit?" -> impact counters update.

Hub flow: staff logs in -> "Intake item" -> category -> guided flat measurements with diagrams -> condition, size label, photo -> item available.

---

## Technical Approach

**Feasibility**: MEDIUM-HIGH. Matching, inventory, and reservations are standard. Camera measurement is the main risk, mitigated by ranges, a manual fallback, and conservative tolerances.

**Architecture Notes**
- Monorepo (npm workspaces): `apps/web` (Next.js App Router, React 19, TypeScript strict, Tailwind, shadcn/ui), `apps/worker` (pg-boss jobs), `packages/fit-engine` (pure TS), `packages/measure` (pure geometry), `packages/db` (Drizzle schema, migrations, seed), `packages/shared` (Zod schemas, units, types).
- Postgres 17 via Docker Compose (port 5433, avoiding the native PG on 5432). Drizzle ORM and migrations. Integration tests run on PGlite (in-process Postgres) so tests need no Docker.
- Auth: Better Auth (email + password, sessions, Drizzle adapter), with a role field and server-side role guards on every action.
- Measurement runs in the browser with `@mediapipe/tasks-vision` PoseLandmarker (landmarks + segmentation mask). WASM and model files are self-hosted under `/public`. Image data never enters a network request (enforced by architecture and an e2e test).
- Measurement values are encrypted at rest with AES-256-GCM using a versioned key (`MEASUREMENT_KEY_V1`). Hub staff and donors never see seeker measurements, only fit results.
- Garment photos: a storage adapter (local disk in dev, S3-compatible in prod). `sharp` strips EXIF and resizes.
- Reservation expiry is lazy (derived from `expires_at`) plus a worker job. A pickup code of 6 characters is stored hashed.
- Security: security headers + CSP, rate limiting on auth and reservation, an audit log table, Zod validation at every boundary.
- Ops: Dockerfile, docker-compose, GitHub Actions CI (lint, typecheck, unit, integration, build, e2e), `/api/health`, pino structured logs.
- i18n: next-intl with `en` and `fil`.

**Measurement method (v1)**
- Scale: user-entered height in cm divided by mask pixel height (top of mask to heel landmarks), from the front photo.
- Widths at chest, waist, and hip levels: front mask width at heights derived from shoulder and hip landmarks (chest at 30% shoulder->hip, waist = narrowest in a 55-85% band, hip = widest in a band around the hip landmarks). Depth comes from the side photo mask at matching normalized heights.
- Circumference: Ramanujan ellipse perimeter of (width/2, depth/2) times a clothing-correction factor.
- Shoulder width: front mask width at the shoulder line. Arm length: shoulder->elbow->wrist polyline. Inseam: crotch point (top of the mask gap between legs) to heel.
- Every value is returned as a value with an uncertainty range. Defaults: circumferences +/- 3 cm, lengths +/- 2 cm, labeled "uncalibrated" until a calibration session.

**Fit engine (v1 rules, versioned config `fit-rules.v1`)**
- Garment circumference = 2 x flat measurement.
- Target range per dimension = body + ease range (by category, dimension, and fit preference).
- Dimension score: 1.0 inside the range, decaying linearly to 0 over a loose tolerance above the range and over a steeper tight tolerance below it. Too small is penalized harder than too big.
- Critical dimensions (chest for tops/outer, waist and hip for bottoms): below the tight tolerance means the item is excluded.
- Measurement uncertainty widens tolerances. "Room to grow" (on by default for under-18) shifts the target up.
- Overall = weighted mean. Labels: Great >= 0.85, Good >= 0.70, Might fit >= 0.50 (with tips), otherwise hidden.
- Every number lives in one config file with unit tests. These are starting values to calibrate with feedback.

**Technical Risks**

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Camera measurements inaccurate | H | Ranges, manual tape fallback, conservative tolerances, calibration session task, feedback metric |
| MediaPipe WASM heavy on budget phones | M | Load only on the measure page, use the lite model, show a progress state, offer manual entry |
| Minor safety and privacy | M | No photo upload, guardian consent, encrypted measurements, staff can't see measurements, export/delete |
| Better Auth API drift | L-M | Pin versions. Fallback: own session auth with argon2 |
| Docker unavailable at build time | M | PGlite driver behind `DB_DRIVER=pglite` for dev and tests |
| Hoarding or reselling | L | Max 3 active reservations, 72 h expiry, no-show tracking |

---

## Implementation Phases

| # | Phase | Description | Status | Parallel | Depends | PRP Plan |
|---|-------|-------------|--------|----------|---------|----------|
| 0 | Unattended setup | Project settings, tooling, CI skeleton, Docker DB | complete | - | - | build plan |
| 1 | Foundation | Monorepo, Next.js shell, db schema + migrations, health, logging, i18n | complete | - | 0 | build plan |
| 2 | Fit engine | Pure TS fit engine, TDD, rules config | complete | with 3 | 1 | build plan |
| 3 | Measurement math | Pure geometry from landmarks + masks, TDD | complete | with 2 | 1 | build plan |
| 4 | Auth, roles, consent | Better Auth, roles, profiles, guardian consent, privacy (export/delete) | complete | - | 1 | build plan |
| 5 | Hubs & inventory | Hub management, guided garment intake, photos, item lifecycle | complete | with 6 | 4 | build plan |
| 6 | Measurement UI | Camera capture, MediaPipe, voice guidance, review/manual entry, encrypted save | complete | with 5 | 3, 4 | build plan |
| 7 | Matching & reservations | Matches, reserve, pickup code, staff collection, fit feedback | complete | - | 2, 5, 6 | build plan |
| 8 | Impact, admin, worker | Dashboards, public impact page, audit viewer, pg-boss jobs | complete | - | 7 | build plan |
| 9 | Hardening | Security review, a11y audit, performance, full e2e, code review | complete | - | 8 | build plan |
| 10 | Demo readiness | Seed data, demo accounts, README, demo video script, Devpost draft, deploy guide | complete | - | 9 | build plan |

### Phase Details

Full task lists, file paths, and verification commands: `.claude/PRPs/plans/sukatshare-build-plan.md`.

### Parallelism Notes

Phases 2 and 3 are pure packages with no shared code and can run in parallel. Phases 5 and 6 touch separate routes and share only the db package. In the autonomous run they execute sequentially in one session (simpler and safer), in the table's order.

---

## Decisions Log

| Decision | Choice | Alternatives | Rationale |
|----------|--------|--------------|-----------|
| Platform | Mobile-first web app (Next.js) | Native app, offline PWA | No install, no device storage, works on any phone. User rejected PWA/IndexedDB |
| Language | TypeScript everywhere | Python backend | One language across UI, engine, and API. Shared Zod types |
| DB | Postgres 17 + Drizzle | Prisma, Supabase | SQL-first, light, migrations as code. Postgres is startup-standard |
| Test DB | PGlite | Testcontainers | No Docker needed for tests, fast and reliable unattended |
| Auth | Better Auth | Auth.js, custom | Email/password + Drizzle adapter + roles. Custom auth as fallback |
| Body measurement | On-device MediaPipe, front+side photos, height-scaled | Server vision API, reference card | Privacy (minors), zero image storage, research shows front+side and segmentation beat single-view silhouettes |
| Garment measurement | Measured by hub staff at intake | Donor self-report | Trusted data, zero donor effort |
| Fit logic | Deterministic, explainable rules | ML model | No training data yet. Explainable to users and judges. Calibrate later from feedback |
| Jobs | pg-boss (Postgres-backed) | Redis/BullMQ | No extra infrastructure |
| Notifications | In-app only | SMS/email | No paid provider accounts needed |
| Languages | English + Filipino | + Bikol | Scope. Bikol later |
| Pickup | Hub pickup with hashed 6-char code + QR | Delivery | No logistics |

---

## Research Summary

**Market Context**
Uniform reuse schemes exist (UK councils, Uniformerly, AU's Uniformd), but they match by size label or filter at best, and council schemes cannot guarantee fit or stock. Measurement-based fit exists only in new-uniform retail (Virtusize). Combining self-measurement with donated-garment matching and hub intake appears unaddressed.

**Technical Context**
Smartphone anthropometry studies report waist and hip precision of 0.5-1.9 cm ([BJN](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/49AFA085C23914A64D2B89CBBD8C8BD8/S0007114523000090a.pdf/evaluation-of-automated-anthropometrics-produced-by-smartphone-based-machine-learning-a-comparison-with-traditional-anthropometric-assessments.pdf)). Multi-view input and segmentation masks outperform single front-view silhouettes ([npj Digital Medicine](https://dx.doi.org/10.1038/s41746-023-00909-5)). MediaPipe-style keypoint pipelines are sensitive to viewpoint, positioning, cropping, and loose clothing ([arXiv 2601.01639](https://arxiv.org/html/2601.01639v1)), which drives the guided pose checks and uncertainty ranges. No published cm-error figures were found for a MediaPipe front+side pipeline, hence the calibration task.

---

*Generated: 2026-12-02*
*Status: APPROVED FOR BUILD - decisions made for an autonomous implementation run*
