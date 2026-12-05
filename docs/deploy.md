# Deploying SukatShare

Deploying is a manual step for you: these paths need accounts with the hosting providers. Both paths use the same environment variables (see the README table). Generate fresh secrets for production. Never reuse e2e, CI or demo values, and never run `npm run db:seed` against production.

## Production environment checklist

| Variable                                                                            | Value                                                                                                                                        |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `DEPLOY_ENV`                                                                        | `production`. Enables boot checks that refuse test-looking secrets, a weak measurement key, `E2E_FAKE_DETECTOR`, and an unset `TRUST_PROXY`. |
| `DATABASE_URL`                                                                      | Managed Postgres connection string, with SSL                                                                                                 |
| `BETTER_AUTH_SECRET`                                                                | `openssl rand -hex 32`                                                                                                                       |
| `BETTER_AUTH_URL`                                                                   | `https://your-domain`                                                                                                                        |
| `MEASUREMENT_KEY_V1`                                                                | `openssl rand -base64 32`. **Back it up.** Losing it makes every stored measurement unreadable.                                              |
| `PICKUP_CODE_SECRET`                                                                | `openssl rand -hex 32`. Changing it invalidates the codes of active reservations.                                                            |
| `CRON_SECRET`                                                                       | `openssl rand -hex 32` (only needed if you use the cron route)                                                                               |
| `TRUST_PROXY`                                                                       | `1` on Vercel, Render or Fly (they set `X-Forwarded-For`). `0` if the app is exposed directly.                                               |
| `STORAGE_DRIVER`                                                                    | `s3` for serverless hosts. `local` only with a persistent disk.                                                                              |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | When `STORAGE_DRIVER=s3`                                                                                                                     |
| `LOG_LEVEL`                                                                         | `info`                                                                                                                                       |

Do not set `E2E_FAKE_DETECTOR` in production.

Run migrations once per release, before the new version takes traffic:

```bash
DATABASE_URL=... npm run db:migrate
```

## Path A: Vercel + Neon + Cloudflare R2

1. **Database:** create a Neon project (Postgres 17) and copy the pooled connection string into `DATABASE_URL`.
2. **Photos:** create a Cloudflare R2 bucket and an API token with read and write access to that bucket.
   - `S3_ENDPOINT` = `https://<account-id>.r2.cloudflarestorage.com`
   - `S3_REGION` = `auto`
3. **Web app:** import the repository into Vercel.
   - Root directory: `apps/web`. Framework: Next.js.
   - Install command: `npm ci` (run at the repository root, which Vercel detects for npm workspaces).
   - Build command: `npm run build`. Its prebuild step copies the MediaPipe model and WASM into `public/` so they're served from your own origin.
   - Add every variable from the checklist.
4. **Background jobs:** Vercel has no long-running worker, so use the cron route.
   - Add a Vercel Cron job (or any external scheduler) that calls `POST https://your-domain/api/cron/expire` every 10 minutes with the header `Authorization: Bearer $CRON_SECRET`.
   - That call expires overdue holds and sends pickup reminders.
   - Daily impact snapshots need the worker (Path B), but they're optional: the dashboards query live data.
5. **Migrate:** run `npm run db:migrate` from your machine with the Neon `DATABASE_URL`.

## Path B: Docker on Render or Fly.io

The web app builds as a Next.js standalone server (`output: 'standalone'`).

1. **Database:** a managed Postgres (Render Postgres, Fly Postgres or Neon).
2. **Web service:**
   - Build: `npm ci && npm run build`
   - Start: `node apps/web/.next/standalone/apps/web/server.js` (with `PORT` set by the platform)
   - Copy `apps/web/.next/static` and `apps/web/public` next to the standalone server, the usual Next.js standalone step.
   - Or use a Dockerfile: a `node:22` base, `npm ci`, `npm run build`, then copy `.next/standalone`, `.next/static` and `public` into the runtime image.
3. **Worker service** (same repository, second service):
   - Start: `npm run start --workspace @sukatshare/worker`.
   - Needs `DATABASE_URL` and `LOG_LEVEL`.
   - It schedules: expire holds every 10 minutes, reminders every 15 minutes, and an impact snapshot daily at 01:00 Asia/Manila.
   - It shuts down gracefully on SIGTERM.
4. **Photos:** a persistent disk with `STORAGE_DRIVER=local` and `UPLOAD_DIR=/data/uploads`, or S3/R2 as in Path A.
5. **Migrate:** run `npm run db:migrate` as a release command or a pre-deploy job.

## After deploying

- Visit `/api/health`. It should return `{"status":"ok","db":true}`.
- Sign up, then promote the first admin directly in the database:
  `update "user" set role = 'admin' where email = 'you@example.org';`
- Create hubs and staff accounts from `/admin`.
- Check that response headers include a CSP and HSTS, and that `/impact` loads.
