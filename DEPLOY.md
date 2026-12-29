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

**What Render's free plan can't do.** It is fine for a demo, not for real use:

- The API sleeps after 15 minutes without visitors, and the next visit takes about a minute.
  Flood checks and overdue alerts don't run while it sleeps.
- It has no disk: uploaded photos and ID scans are lost on every sleep, restart or deploy.
- It can't send email through Gmail (the SMTP ports are blocked). Leave `GMAIL_USER` and
  `GMAIL_PASSWORD` empty there. Citizens can then report without confirming their email, but
  password reset and officer sign-up don't work; an admin can add officers instead.
- Its free PostgreSQL database expires after 30 days. Neon's free database is a better fit.

---

## 1. Before you start

1. Push the latest code to GitHub (`main` branch).
2. Make **new** secrets for production. Never reuse the ones in your local `.env`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Run it twice: for `JWT_SECRET` and `ADMIN_JWT_SECRET`.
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
   | Build command | `npm ci --include=dev && npm run build` |
   | Start command | `npm run start:prod` |
   | Health check path | `/health` |

   `--include=dev` matters: with `NODE_ENV=production`, npm otherwise skips the build tools
   and the build fails.

3. **Environment variables** (see `Backend/.env.example` for the full list):

   | Key | Value |
   |-----|-------|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | the database URL from step 2 |
   | `DB_SSL` | `true` (use `false` only with Render's *internal* URL if TLS errors appear) |
   | `JWT_SECRET`, `ADMIN_JWT_SECRET` | the two new secrets |
   | `STORAGE_DIR` | the folder on your disk for uploaded files, e.g. `/var/data` (see step 4) |
   | `CORS_ORIGIN` | your website address, e.g. `https://dhaka-drainage.vercel.app` (comma-separate several) |
   | `GMAIL_USER`, `GMAIL_PASSWORD` | the Gmail address and App Password |
   | `FRONTEND_URL` | your website address; used for links in emails (reset, confirm, notifications) |
   | `GOOGLE_CLIENT_ID` | optional: turns on "Sign in with Google" (see *Optional features*) |
   | `ANTHROPIC_API_KEY` | optional: turns on the AI report helper |
   | `REQUIRE_EMAIL_VERIFICATION` | `true` (default) makes citizens confirm their email before reporting |
   | `ESCALATION_ENABLED` | `true` (default) raises overdue complaints and reminds engineers |
   | `FLOOD_WARNINGS_ENABLED` | `true` (default) checks the rain forecast every hour and warns people near areas likely to flood |
   | `PUSHER_*` | optional; leave unset to skip browser push |

   Don't set `PORT`: Render provides it, and the API reads it.
   Leave `TYPEORM_SYNC` unset. In production the schema is managed only by migrations.

4. **Uploaded files need a persistent disk** (paid plans only). Without one, every deploy
   deletes them. All uploads live in one folder, so one disk is enough:

   - Render: your service → **Disks** → add a disk with mount path `/var/data`.
   - Set `STORAGE_DIR` to that same path, `/var/data`.

   The API creates the rest: `uploads/` for complaint, repair and profile photos, and
   `private/` for officers' ID scans, which are never served publicly. If the folder can't be
   written to, the API stops at start-up and says so in the log. On a free plan, leave
   `STORAGE_DIR` unset. On a VPS, use a folder outside the deploy directory and back it up.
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

4. Deploy. Then set the API's `CORS_ORIGIN` and `FRONTEND_URL` to the Vercel address and redeploy the API.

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

1. **Do this straight after deploying.** Open the website → **Sign up → Admin**. The very first
   admin account can be created without signing in, by anyone who opens the site. Its email
   must end in `@citycorporation.bd`. After that, only admins can add admins.
2. As the admin, add field engineers (**Engineers**) and check **Zone officers**. Officers who
   sign up on the website can't sign in until an admin approves them there.
3. Report a test problem as a citizen, assign it as an officer, and resolve it as an
   engineer. Check that photos still load after you redeploy the API (that proves the disk works).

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

Moving uploaded files too? Copy `Backend/storage` to the new `STORAGE_DIR`. Versions before
`STORAGE_DIR` kept them in `Backend/uploads` and `Backend/private`: move those two folders into
the storage folder.

## 8. Security checklist

- [ ] New, long, random `JWT_SECRET` and `ADMIN_JWT_SECRET` (different from each other).
- [ ] The first admin account was created by you.
- [ ] `.env` files and `Backend/storage/` are **not** in git (`.gitignore` already covers them).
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
