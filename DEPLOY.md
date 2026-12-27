# Deploying the Dhaka Road & Drainage Issue Reporting System

The app has three parts:

| Part | Folder | What it is | Suggested host |
|------|--------|-----------|----------------|
| Database | – | PostgreSQL 14+ | Neon, Supabase, Render Postgres or Railway |
| API | `Backend/` | NestJS on Node 20+ | Render, Railway, or any VPS |
| Website | `frontend/` | Next.js 16 | Vercel (easiest), or the same host as the API |

The steps below use **Render** for the database and API and **Vercel** for the website,
because both have free tiers and deploy straight from GitHub. Any host that runs Node works
the same way.

---

## 1. Before you start

1. Push the latest code to GitHub (`main` branch).
2. Make **new** secrets for production. Never reuse the ones in your local `.env`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Run it three times: for `JWT_SECRET`, `ADMIN_JWT_SECRET` and `SESSION_SECRET`.
3. For email (officer sign-up codes and the admin mail page), create a Gmail
   **App Password**: Google Account → Security → 2-Step Verification → App passwords.

## 2. Database (Render Postgres)

1. Render dashboard → **New → PostgreSQL**. Pick a name and region (Singapore is closest to Dhaka).
2. When it is ready, copy the **Internal Database URL** if the API is also on Render.
   Copy the **External** one if the API runs somewhere else.

The tables are created by **migrations** when the API starts for the first time, so there is
nothing to run by hand.

## 3. API (Render Web Service)

1. **New → Web Service** → connect the GitHub repository.
2. Settings:

   | Setting | Value |
   |---------|-------|
   | Root directory | `Backend` |
   | Runtime | Node |
   | Build command | `npm ci && npm run build` |
   | Start command | `npm run start:prod` |
   | Health check path | `/health` |

3. **Environment variables** (see `Backend/.env.example` for the full list):

   | Key | Value |
   |-----|-------|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | the database URL from step 2 |
   | `DB_SSL` | `true` (use `false` only with Render's *internal* URL if TLS errors appear) |
   | `JWT_SECRET`, `ADMIN_JWT_SECRET`, `SESSION_SECRET` | the three new secrets |
   | `CORS_ORIGIN` | your website address, e.g. `https://dhaka-drainage.vercel.app` (comma-separate several) |
   | `GMAIL_USER`, `GMAIL_PASSWORD` | the Gmail address and App Password |
   | `FRONTEND_URL` | your website address; used for links in emails (reset, confirm, notifications) |
   | `GOOGLE_CLIENT_ID` | optional: turns on "Sign in with Google" (see *Optional features*) |
   | `ANTHROPIC_API_KEY` | optional: turns on the AI report helper |
   | `REQUIRE_EMAIL_VERIFICATION` | `true` (default) makes citizens confirm their email before reporting |
   | `ESCALATION_ENABLED` | `true` (default) raises overdue complaints and reminds engineers |
   | `PUSHER_*` | optional; leave unset to skip browser push |

   Don't set `PORT`: Render provides it, and the API reads it.
   Leave `TYPEORM_SYNC` unset. In production the schema is managed only by migrations.

4. **Uploaded photos need a persistent disk.** Complaint photos, repair photos and admin
   photos are saved in `Backend/uploads`, and officers' NID scans in `Backend/private`.
   A plain web service loses these files on every deploy. Add a **Disk** (Render: Settings →
   Disks) mounted at `/opt/render/project/src/Backend/uploads`, plus a second one (or a
   symlink) for `private`. On a VPS, keep those folders outside the deploy directory and back
   them up.
5. Deploy. Open `https://<your-api>.onrender.com/health`. You should see
   `{"status":"ok","database":"up",…}`.

## 4. Website (Vercel)

1. Vercel → **Add New → Project** → import the repository.
2. **Root directory:** `frontend`. The framework (Next.js) is detected automatically.
3. Environment variables (see `frontend/.env.example`):

   | Key | Value |
   |-----|-------|
   | `NEXT_PUBLIC_API_ENDPOINT` | the API address, e.g. `https://<your-api>.onrender.com`, with no trailing slash |
   | `NEXT_PUBLIC_PUSHER_INSTANCE_ID` | optional |

4. Deploy. Then add the Vercel address to the API's `CORS_ORIGIN` and redeploy the API.

> `NEXT_PUBLIC_…` values are built into the website when it is built. If you change one,
> redeploy the website.

### Hosting the website yourself instead

```powershell
cd frontend
npm ci
$env:NEXT_OUTPUT = "standalone"; npm run build
node .next/standalone/server.js
```

Copy `.next/static` to `.next/standalone/.next/static` and `public` to
`.next/standalone/public` before starting. Put Nginx or Caddy in front for HTTPS.

### Optional features

- **Sign in with Google.** Google Cloud Console → APIs & Services → Credentials → *Create
  credentials → OAuth client ID* → *Web application*. Under *Authorised JavaScript origins*
  add `http://localhost:5000` and your website address. Copy the client ID into
  `GOOGLE_CLIENT_ID` on the API (the website reads it from the API, nothing to set there).
  Citizens get an account on first use; officers, engineers and admins must already have an
  account with the same email.
- **AI report helper.** Create an API key in the Claude Console (platform.claude.com → API
  keys) and set `ANTHROPIC_API_KEY`. New reports are then sorted into a category, given a
  suggested priority and a one-line summary for staff, and citizens get an
  "Improve with AI" button. Usage is billed to that Console account. Leave the key empty and
  everything else works as before.
- **Email.** Password reset, email confirmation and notification emails all use
  `GMAIL_USER` / `GMAIL_PASSWORD` (or `MAIL_HOST`… for another SMTP server). Without
  them the links are printed to the API log in development and citizens aren't asked to
  confirm their email.
- **Live updates** use WebSockets on the API's own address; Render supports them with no
  extra setup. Behind your own Nginx, pass the `Upgrade` and `Connection` headers for
  `/socket.io/`.
- **Installable app.** The site is a PWA: on HTTPS, Chrome/Edge/Android offer "Install",
  and pages opened before keep working offline.

## 5. First run

1. Open the website → **Sign up → Admin**. The very first admin account can be created
   without signing in. After that, only admins can add admins.
2. As the admin, add field engineers (**Engineers**) and check **Zone officers**.
3. Report a test problem as a citizen, assign it as an officer, and resolve it as an
   engineer. Check that photos still load after the API restarts (that proves the disk works).

## 6. Updating the app later

- Push to `main`. Render and Vercel redeploy automatically.
- **Changed an entity (database table)?** Create a migration locally and commit it:

  ```powershell
  cd Backend
  npm run migration:generate
  ```

  This compares your entities with the database named in your local `.env`. Rename the
  generated file in `src/database/migrations/` to something meaningful if you like, commit it,
  and push. Production applies it at the next start.

## 7. Moving an existing database

If you load a database that was created by `TYPEORM_SYNC=true`, for example a dump of your
local one, its tables already exist but it has no migration history. Mark the initial
migration as applied once, so it isn't run on top of the existing tables:

```powershell
cd Backend
npm run build
npx typeorm -d dist/database/data-source.js migration:run --fake
```

Run this with that database's settings in the environment.

## 8. Security checklist

- [ ] New, long, random `JWT_SECRET`, `ADMIN_JWT_SECRET` and `SESSION_SECRET` (all different).
- [ ] `.env` files and `Backend/private/` are **not** in git (`.gitignore` already covers them).
- [ ] `CORS_ORIGIN` lists only your website's address.
- [ ] `TYPEORM_SYNC` is unset in production.
- [ ] HTTPS on both the API and the website (Render and Vercel provide it).
- [ ] Database backups are switched on in your host's dashboard.
- [ ] Run `npm audit` in both folders and update packages with known fixes.

## Local development (for reference)

```powershell
# API: http://localhost:3000
cd Backend
copy .env.example .env   # then fill it in
npm install
npm run start:dev
```

```powershell
# Website: http://localhost:5000
cd frontend
copy .env.example .env
npm install
npm run dev
```
