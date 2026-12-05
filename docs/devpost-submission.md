# SukatShare: Devpost submission

**Tagline:** Donated school uniforms and work clothes, matched to the people they actually fit, using a phone camera and nothing leaves the phone.

## Inspiration

Every school year, Filipino families stretch their budgets for uniforms, and job seekers need presentable clothes for interviews. DepEd made uniforms optional in public schools because of the cost, yet the cost burden stayed. At the same time, donation drives hand out the wrong sizes, and the Philippines sends a reported 267,000 tons of textiles to landfill each year. The clothes exist. What's missing is knowing whether they fit.

## What it does

SukatShare is a free clothing exchange with four roles:

- **Seekers** (students, guardians, job seekers) measure themselves with two phone photos, or a tape measure. Pose detection runs in the browser. Only numbers are saved, encrypted, and the photos never leave the phone.
- **Hub staff** at schools, community centers and barangay halls measure each donated garment at intake with a guided form, then hand items over with a pickup code.
- **Donors** pledge clothes to a hub.
- **Admins** run hubs and staff, and see an impact dashboard: items reused, estimated kilograms diverted from landfill, estimated pesos saved, fit success rate, and pickup rate.

A transparent fit engine ranks matches and explains each one ("chest fits well, sleeves 2 cm long"). Seekers reserve an item for 72 hours, collect it with a code or QR, and report whether it fit. That feedback is our real accuracy metric. The app works in English and Filipino.

## How we built it

- **Stack:** TypeScript (strict) monorepo. Next.js 16 App Router with React 19 and Tailwind. Postgres 17 with Drizzle. Better Auth. next-intl. pg-boss for background jobs.
- **On-device measurement:** MediaPipe Pose Landmarker (self-hosted WASM and model) for landmarks and segmentation. A pure `measure` package turns landmarks and masks into circumferences (ellipse model from front and side widths) and lengths, with uncertainty ranges.
- **Fit engine:** a pure, versioned rules package (ease per dimension and category, critical dimensions, plain-language reasons). Built test-first with 90%+ coverage.
- **Privacy and security:**
  - AES-256-GCM per user (the user id as associated data).
  - HMAC pickup codes, of which only a hash is stored.
  - Hub-scoped queries for staff.
  - A nonce-based CSP, rate limits and an audit log.
  - Self-service data export and deletion, with guardian consent for minors.
- **Quality:** about 220 unit and integration tests (repositories on PGlite, plus race tests on real Postgres) and 20 Playwright end-to-end flows. One of them fails if any image is ever uploaded. We also ran accessibility (WCAG 2.2 AA), security and silent-failure audits.

## Challenges we ran into

- Getting reliable body widths from a single phone photo: loose clothing, arms touching the torso, and people standing too close. We added a live pose check (arms out, feet apart, whole body in frame), a 3-second hold, and a clothing correction factor that we still need to calibrate.
- Keeping the camera wizard accessible: screen-reader announcements, voice prompts, focus management, and a manual tape-measure path for anyone who can't or won't use the camera.
- Race conditions when two seekers reserve the last item at the same moment. A partial unique index plus row locks guarantee that exactly one wins.

## Accomplishments that we're proud of

- Photos never leave the device, and we test that.
- Every match explains itself, with no black box.
- Hub staff never see body measurements. The waiting list shows only a short name until a pickup code matches.
- A full loop from measuring to matching, reserving, pickup, fit feedback and the impact dashboard, in two languages.

## What we learned

Fit is a two-sided measurement problem. Measuring the garment at intake matters as much as measuring the person, and the "did it fit?" answer is the only honest accuracy metric.

## What's next

- Run a tape-vs-camera calibration session with 5–10 volunteers and publish the error ranges.
- Pilot with one school and one barangay hall.
- SMS pickup reminders through a local provider, and shoe sizing.
- A per-category "room to grow" setting for growing students.

## Built with

TypeScript · Next.js · React · Tailwind CSS · PostgreSQL · Drizzle ORM · Better Auth · MediaPipe Tasks Vision · next-intl · pg-boss · Zod · pino · Vitest · Playwright · Docker
