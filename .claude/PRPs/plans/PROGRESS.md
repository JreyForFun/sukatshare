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
