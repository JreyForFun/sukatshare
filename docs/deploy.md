# Deploying SukatShare for free

This guide puts SukatShare online with free plans only. No credit card is needed.

| Piece          | Service                               | Free plan (check the pricing pages, they change)                           |
| -------------- | ------------------------------------- | -------------------------------------------------------------------------- |
| Web app        | [Vercel](https://vercel.com) Hobby    | Free for non-commercial projects, HTTPS included                           |
| Database       | [Neon](https://neon.com) Free         | Postgres 17, about 0.5–1 GB, sleeps after 5 minutes idle and wakes in ~1 s |
| Garment photos | [Supabase](https://supabase.com) Free | 1 GB file storage with an S3-compatible API                                |
| Background job | GitHub Actions                        | Free on public repositories (2,000 minutes a month on private ones)        |

It takes about 45 minutes. You only do this once; after that every `git push` to `main` redeploys.

> Why not Cloudflare R2 for photos? It also works (set the same `S3_*` variables), but it may ask for a card before you can make a bucket. Supabase does not.

Keep a notes file or password manager open: you will copy several values between sites.

---

## Step 1. Push the code to GitHub

In a terminal in the project folder:

```powershell
git push -u origin main
```

Open `https://github.com/JreyForFun/sukatshare` and check the files are there. Making the repository **public** keeps GitHub Actions free without limits (Settings → General → Danger Zone → Change visibility). Hackathons usually ask for a public repo anyway.

## Step 2. Make your production secrets

Run this once in PowerShell and save the four lines somewhere safe:

```powershell
node -e "const c=require('crypto');for(const n of ['BETTER_AUTH_SECRET','PICKUP_CODE_SECRET','CRON_SECRET'])console.log(n+'='+c.randomBytes(32).toString('hex'));console.log('MEASUREMENT_KEY_V1='+c.randomBytes(32).toString('base64'))"
```

- **Back up `MEASUREMENT_KEY_V1`.** If you lose it, every saved measurement becomes unreadable.
- Never reuse the e2e, CI or demo values. The app refuses to start in production if a secret looks like a test value.

## Step 3. Database (Neon)

1. Go to [neon.com](https://neon.com), click **Sign up**, and continue with GitHub.
2. Create a project:
   - Name: `sukatshare`
   - Postgres version: **17**
   - Region: **AWS Asia Pacific (Singapore)** (closest to the Philippines)
3. On the project dashboard click **Connect**. You need two connection strings:
   - With **Connection pooling ON**: save it as `DATABASE_URL` (for Vercel).
   - With **Connection pooling OFF** (the "direct" one): save it as `MIGRATE_URL` (for Step 4 only).

   Both look like `postgresql://user:password@ep-....neon.tech/neondb?sslmode=require...`.

## Step 4. Create the tables

From the project folder on your computer, with the **direct** string from Step 3:

```powershell
$env:DATABASE_URL = "paste the direct (pooling OFF) string here"
npm run db:migrate
Remove-Item Env:DATABASE_URL
```

You should see the migrations apply with no error. If it fails with a `channel_binding` error, delete `&channel_binding=require` from the end of the string and try again.

## Step 5. Photo storage (Supabase)

1. Go to [supabase.com](https://supabase.com), click **Start your project**, and continue with GitHub.
2. **New project**:
   - Name: `sukatshare-photos`
   - Database password: let it generate one (the app doesn't use Supabase's database)
   - Region: **Southeast Asia (Singapore)**
3. Left menu → **Storage** → **New bucket**:
   - Name: `garment-photos`
   - Leave **Public bucket OFF**. The app serves photos itself, so the bucket stays private.
4. **Project Settings** → **Storage** → **S3 Connection**:
   - Make sure **S3 protocol connection** is enabled.
   - Copy the **Endpoint** (like `https://abcd1234.storage.supabase.co/storage/v1/s3`) and the **Region** (like `ap-southeast-1`).
   - Under **S3 Access Keys** click **New access key**, then copy the **Access key ID** and **Secret access key**. The secret is shown once.

Note: Supabase pauses free projects after a week with no activity. If photos stop loading after a quiet week, open the Supabase dashboard and click **Restore project**.

## Step 6. Web app (Vercel)

1. Go to [vercel.com](https://vercel.com), click **Sign Up**, choose **Hobby**, and continue with GitHub.
2. **Add New** → **Project** → find `sukatshare` → **Import**. (If it isn't listed, click **Adjust GitHub App Permissions** and allow the repository.)
3. On the configure screen:
   - **Project Name**: `sukatshare` (or any free name). Your site will be `https://<project-name>.vercel.app`.
   - **Framework Preset**: Next.js
   - **Root Directory**: click **Edit**, choose `apps/web`
   - Leave the build and install commands as they are. `apps/web/vercel.json` makes Vercel install the whole monorepo from the repository root (installing only `apps/web` misses shared tools such as TypeScript).
4. Open **Environment Variables** and add each of these (Key, then Value):

   | Key                    | Value                                                     |
   | ---------------------- | --------------------------------------------------------- |
   | `DEPLOY_ENV`           | `production`                                              |
   | `DATABASE_URL`         | the **pooled** Neon string from Step 3                    |
   | `BETTER_AUTH_URL`      | `https://<project-name>.vercel.app` (no slash at the end) |
   | `BETTER_AUTH_SECRET`   | from Step 2                                               |
   | `MEASUREMENT_KEY_V1`   | from Step 2                                               |
   | `PICKUP_CODE_SECRET`   | from Step 2                                               |
   | `CRON_SECRET`          | from Step 2                                               |
   | `TRUST_PROXY`          | `1`                                                       |
   | `STORAGE_DRIVER`       | `s3`                                                      |
   | `S3_BUCKET`            | `garment-photos`                                          |
   | `S3_ENDPOINT`          | the Supabase endpoint from Step 5                         |
   | `S3_REGION`            | the Supabase region from Step 5                           |
   | `S3_ACCESS_KEY_ID`     | from Step 5                                               |
   | `S3_SECRET_ACCESS_KEY` | from Step 5                                               |
   | `LOG_LEVEL`            | `info`                                                    |

   Tip: you can paste several `KEY=value` lines at once into the first Key box.

5. Click **Deploy** and wait for "Congratulations" (about 3–5 minutes). The build downloads the MediaPipe pose model so phones load it from your own site.
6. Put the functions next to the database: **Settings** → **Functions** → **Function Region** → **Singapore (sin1)** → Save. Then **Deployments** → the latest one → **⋯** → **Redeploy**. Without this, every page makes several round trips from the US to Singapore.
7. Check the real address under **Settings** → **Domains**. If it is not exactly what you put in `BETTER_AUTH_URL` (Vercel adds a suffix when a name is taken), fix `BETTER_AUTH_URL` under **Settings** → **Environment Variables** and redeploy.

## Step 7. Check it works

1. Open `https://<project-name>.vercel.app/api/health`. It should show `{"status":"ok","db":true}`.
   - `db:false`: `DATABASE_URL` is wrong, or Step 4 was skipped.
   - An error page: open Vercel → **Logs**. A line starting `Unsafe production config` or `Invalid ... environment` names the variable to fix.
2. Open the site on your phone and sign up with your own email. HTTPS is automatic, so the camera works on any phone.

## Step 8. Make yourself admin

In Neon: your project → **SQL Editor**, then run (with the email you signed up with):

```sql
update "user" set role = 'admin' where email = 'you@example.com';
```

Sign out and back in. Now **Admin** lets you create hubs and staff accounts.

## Step 9. Turn on the hourly job

Holds that are not collected must expire, and seekers get a reminder before theirs runs out. Vercel's free cron only runs once a day, so a free GitHub Actions job (`.github/workflows/expire-holds.yml`) does it every hour:

1. GitHub → your repository → **Settings** → **Secrets and variables** → **Actions**.
2. **Variables** tab → **New repository variable**: Name `APP_URL`, Value `https://<project-name>.vercel.app`.
3. **Secrets** tab → **New repository secret**: Name `CRON_SECRET`, Value the same `CRON_SECRET` as in Vercel.
4. **Actions** tab → **Expire holds** → **Run workflow**. After a few seconds it should be green, and its log ends with something like `{"expired":0,"reminders":0}`.

## Optional: demo accounts for judges

The live site starts empty. For a hackathon you can load the demo hubs, items and accounts so judges can try every role. Only do this while the site has no real users, and **pick your own password**: the README one is public, and the demo admin can manage everything.

```powershell
$env:DATABASE_URL = "paste the direct (pooling OFF) Neon string"
$env:MEASUREMENT_KEY_V1 = "the same value as in Vercel"
$env:DEMO_PASSWORD = "a password only you and the judges know"
npm run db:seed
Remove-Item Env:DATABASE_URL, Env:MEASUREMENT_KEY_V1, Env:DEMO_PASSWORD
```

Give judges the accounts from the README table with your password. Before real use, make a fresh Neon project (Steps 3–4) without the seed.

## Updating the site

- Code changes: commit and `git push`. Vercel redeploys `main` automatically.
- If the change adds a migration (a new file in `packages/db/drizzle/`), run Step 4 again **before** pushing.

## Other hosts (Docker on Render or Fly.io)

The web app also builds as a Next.js standalone server (`output: 'standalone'`):

- Build `npm ci && npm run build`, start `node apps/web/.next/standalone/apps/web/server.js`, and copy `apps/web/.next/static` and `apps/web/public` next to it.
- Run the worker as a second service: `npm run start --workspace @sukatshare/worker` (needs `DATABASE_URL`). It expires holds every 10 minutes, sends reminders every 15 minutes and saves a daily impact snapshot, so the GitHub Actions job isn't needed.
- With a persistent disk you can use `STORAGE_DRIVER=local` and `UPLOAD_DIR=/data/uploads` instead of S3.
- Use the same variables as Step 6, with `TRUST_PROXY=1` behind the platform's proxy.
