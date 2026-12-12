# SukatShare: Code for Humanity hackathon project

Community clothing exchange that matches donated school uniforms and work clothes to low-income students and job seekers using guided phone-based self-measurement.

## Sources of truth
- PRD (scope, decisions, metrics): `.claude/PRPs/prds/sukatshare.prd.md`
- Build plan (phases, tasks, data model, fit rules, gates, fallbacks): `.claude/PRPs/plans/sukatshare-build-plan.md`
- Progress log (read first when resuming): `.claude/PRPs/plans/PROGRESS.md`
- Blockers log: `.claude/PRPs/plans/BLOCKERS.md`

## Autonomous build mode
The user is away during the build and will not answer questions.
- Follow the build plan's Execution Protocol exactly. Make reasonable decisions, record them in `PROGRESS.md`, and keep going.
- Commits: approved. **Commit every logical change** (each feat, fix, test, refactor, docs, chore or perf) locally as soon as it works and its workspace's lint, typecheck and tests pass. Use Conventional Commits with a scope, for example `feat(fit-engine): ...` or `fix(web): ...`. After each phase gate, add `chore(phase-N): gate passed`. Never add co-author or "Generated with" lines. **Never push.**
- Never deploy, create accounts, spend money, use paid APIs, or touch files outside this folder (starting Docker Desktop is fine).
- Never commit `.env*` files except `.env.example`.

## Stack (decided)
TypeScript strict, npm workspaces monorepo, Next.js App Router + React 19 + Tailwind + shadcn/ui, Postgres 17 (docker compose, port 5433) with Drizzle, PGlite for tests, Better Auth, next-intl (en, fil), MediaPipe tasks-vision in the browser, pg-boss worker, Vitest, Playwright.

## Non-negotiables
- Body photos never leave the device. Only numbers are stored, encrypted at rest.
- Hub staff and donors never see seeker measurements.
- Fit engine and measurement math are pure, tested packages (TDD, 90%+ coverage).
- WCAG 2.2 AA, mobile-first, 44px touch targets.
