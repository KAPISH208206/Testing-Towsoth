# Production Deployment — Towsoth Edu

Operational guide for deploying the platform. It documents what the code
actually requires; every check below corresponds to a startup guard, test, or
verified behavior in the repository.

**Do not deploy from an uncommitted working tree.** Build and tag a commit,
then deploy that commit to both hosts.

---

## 1. Architecture

| Component | Technology | Host (recommended) |
|-----------|------------|--------------------|
| Frontend | React 18 + Vite 6 + TailwindCSS v4 (static build) | Vercel |
| Backend | Node.js + Express 4 + Mongoose 8 (long-running process) | Render |
| Database | MongoDB 7/8 (Atlas or equivalent) | MongoDB Atlas |
| Email | SMTP via Nodemailer | Any transactional SMTP provider |
| Uploads (optional) | Cloudinary | Cloudinary |
| AI features (optional) | Anthropic API | Anthropic |

The frontend is a static SPA served from `frontend/build/`. It talks to the
backend at `VITE_API_BASE_URL` and authenticates with a Bearer access token
plus an HttpOnly refresh cookie. In production the cookie is
`Secure; SameSite=None; Path=/api/auth`, so **both origins must be HTTPS** and
the frontend must call the backend over HTTPS.

Institution login is route-based: `https://<frontend>/login/<institution-slug>`.
No wildcard DNS or per-tenant subdomain is required.

---

## 2. Prerequisites

- Node.js 20 or newer (verified on Node 22).
- A MongoDB 7/8 deployment with a dedicated database, e.g. `towsoth_edu`.
- Two HTTPS origins (frontend and API). Custom domains are recommended.
- An SMTP account that can send from a verified sender/domain (SPF + DKIM).
- Access to set environment variables on both hosts.

---

## 3. Environment variables

Never commit real values. `.env.example` files list the full set.

### 3.1 Backend (Render)

Required in production (the server **refuses to boot** if any is missing or
insecure):

| Variable | Notes |
|----------|-------|
| `NODE_ENV` | Must be `production` |
| `PORT` | Set by the host (Render injects it) |
| `MONGO_URI` | Full connection string **including the database name** |
| `JWT_ACCESS_SECRET` | Random, ≥ 32 chars, different from the refresh secret |
| `JWT_REFRESH_SECRET` | Random, ≥ 32 chars |
| `APP_URL` | Public frontend URL used in emailed links, `https://...` |
| `CLIENT_ORIGIN` | Exact allowed frontend origin(s), comma-separated, `https://...` |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Invitations and password resets fail without these |

Strongly recommended:

| Variable | Default | Notes |
|----------|---------|-------|
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access-token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Sign-in lifetime |
| `TRUST_PROXY_HOPS` | `1` | Number of reverse proxies; `0` if the API is directly exposed |
| `API_RATE_LIMIT` | `3000` | Requests / IP / 15 min across the API |
| `SMTP_PORT` | `587` | |
| `SMTP_SECURE` | `false` | Set `true` for implicit TLS (usually port 465) |
| `SMTP_FROM_NAME` | `Towsoth Edu` | Display name on outgoing mail |
| `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | — | Bootstrap platform owner; created only if no super admin exists |
| `MASTER_ADMIN_NAME`, `MASTER_ADMIN_EMAIL`, `MASTER_ADMIN_PASSWORD` | — | Optional second bootstrap account |
| `ANTHROPIC_API_KEY` | — | Required only for AI features; endpoints return 503 without it |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | — | Required only for uploads |

The startup guard rejects placeholder/short JWT secrets, identical access and
refresh secrets, the publicly documented demo passwords
(`SuperAdmin@123`, `Admin@123`), non-HTTPS `APP_URL`/`CLIENT_ORIGIN`, and any
missing required production variable. A failed guard exits with status 1, so
the host marks the deploy unhealthy instead of serving a broken instance.

Generate secrets locally, then paste them into the host dashboard:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 3.2 Frontend (Vercel)

| Variable | Value |
|----------|-------|
| `VITE_API_BASE_URL` | `https://<api-host>/api` (include `/api`, no trailing slash) |

Vite inlines `VITE_*` variables **at build time**. After changing this value,
trigger a new deployment; editing it in the dashboard alone does not rebuild
the bundle. If it is missing, the client falls back to same-origin `/api` and
logs an error — that only works when the frontend and API share an origin.

---

## 4. Database setup and migration

1. Create the database and a dedicated user with read/write access to it only.
2. Restrict network access. Render's outbound IPs change; either allow the
   host's documented ranges or use `0.0.0.0/0` with a strong password and TLS
   (`mongodb+srv://` enforces TLS).
3. Set `MONGO_URI` to the full string:
   `mongodb+srv://<user>:<password>@<cluster>/towsoth_edu?retryWrites=true&w=majority`
4. Back up the database before the first production migration (Atlas: take an
   on-demand snapshot).
5. Run the institution-slug migration **once per environment** from a machine
   that can reach the database, with the production `MONGO_URI` in the
   environment:

   ```bash
   cd backend
   npm ci
   node scripts/backfill-institution-slugs.js          # dry run: report only
   node scripts/backfill-institution-slugs.js --apply  # write
   ```

   The script is idempotent: it only fills missing/empty slugs, never renames
   or deletes, uses conditional updates so concurrent runs are safe, and exits
   non-zero if any slug is still missing, invalid, or duplicated. It logs only
   the database name, never the connection string.

6. Verify the unique indexes exist (activation/reset tokens, institution slug,
   institution user ID). In `mongosh` against the production database:

   ```js
   db.institutions.getIndexes()  // slug: unique
   db.admins.getIndexes()        // institutionUserId: unique (sparse)
   db.students.getIndexes()      // passwordResetTokenHash: sparse
   db.faculties.getIndexes()     // passwordResetTokenHash: sparse
   ```

   If an index is missing, run `db.<collection>.createIndexes()` from the
   Mongoose models or re-run the migration. Do not create the same index with
   different options; MongoDB will reject it.

7. Do **not** run `npm run seed` in production. It is for local demo data
   (default plans) only. Bootstrap accounts are created automatically at
   startup when the corresponding collection is empty.

---

## 5. Deploy the backend (Render)

1. New **Web Service** → connect the repository.
2. Root directory: `backend`.
3. Build command: `npm ci`.
4. Start command: `npm start` (`node server.js`).
5. Health check path: `/api/health`.
6. Add every production variable from §3.1. Set `NODE_ENV=production`,
   `TRUST_PROXY_HOPS=1`, and `CLIENT_ORIGIN` to the exact Vercel production
   origin (for example `https://app.example.com`; add
   `https://www.example.com` as a second comma-separated entry if used).
7. Deploy and confirm the logs show:
   - `Towsoth Edu backend running`
   - `NODE_ENV: production`
   - the exact CORS origins
   - no startup-guard error

Do not enable auto-deploy on every push until the smoke tests below pass. The
process handles `SIGTERM`/`SIGINT`: it stops accepting connections, closes the
HTTP server, then disconnects MongoDB (15 s hard limit).

### Multiple instances

Rate limiting uses an in-memory store and institution status is cached in
memory per process. A single instance is the supported production topology.
If you scale horizontally, move rate limiting to a shared store and account
for the 30 s institution-status cache on each instance.

---

## 6. Deploy the frontend (Vercel)

1. Import the repository as a Vercel project.
2. Root directory: `frontend`. `vercel.json` already sets the Vite framework,
   build command `npm run build`, output directory `build`, and the SPA rewrite
   to `index.html`.
3. Add `VITE_API_BASE_URL` for **Production** (and Preview/Development if
   used). Preview deployments need their own exact origin added to the
   backend's `CLIENT_ORIGIN`, otherwise credentialed requests are blocked.
4. Deploy.
5. Open `https://<frontend>/login` and confirm the app loads and can reach the
   API. A CORS failure appears in the browser console and in the backend log
   as `CORS blocked origin`.

---

## 7. Email

Password recovery and invitations are unusable without working SMTP.

- Use a provider that supports SMTP credentials and a verified sender domain.
- Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and
  `SMTP_FROM_NAME`.
- `SMTP_FROM` is derived from `SMTP_USER`; the sender must be authorized by
  the provider.
- Activation links expire after **48 hours**; password-reset links expire after
  **1 hour**. Both are stored hashed, are single-use, and are invalidated by a
  successful use.
- Emails are sent asynchronously from the request path. A failed send is logged
  as `Email failed to <address>` but does not reveal account existence to the
  caller.
- Recovery responses are identical for existing and unknown accounts, so the
  UI cannot be used to enumerate users.

---

## 8. First-run bootstrap

On first boot with an empty database:

- The super admin and master admin are created from the `*_ADMIN_*` variables.
- Default plans are **not** created unless the seeder is run. Create plans in
  Super Admin → Plans & Features if the UI lists none.

Immediately after first login:

1. Change the bootstrap passwords (if they were generated by someone else).
2. Confirm the super admin can create an institution.
3. Create the first institution with its administrator and complete activation
   from the real invitation email.

---

## 9. Smoke tests after every deploy

Run these against production. They are read-only except where noted.

```bash
# 1. Liveness + database connectivity
curl -fsS https://<api-host>/api/health
# → {"success":true,...,"database":"up",...}

# 2. CORS rejects an unlisted origin
curl -s -o /dev/null -w "%{http_code}\n" \
  -H "Origin: https://evil.example" https://<api-host>/api/health
# → 403 {"success":false,"message":"Origin not allowed."}

# 3. Login and cookie flags (replace credentials)
curl -s -D - -o /dev/null -X POST https://<api-host>/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: https://<frontend-host>" \
  -d '{"email":"<super-admin-email>","password":"<password>"}'
# → 200, Set-Cookie contains HttpOnly; Secure; SameSite=None; Path=/api/auth
```

Then in the browser:

- [ ] `/login` loads with no console errors.
- [ ] Super admin logs in and the dashboard shows real counts (not placeholders).
- [ ] Super admin creates a test institution; the admin invitation email arrives.
- [ ] The activation link opens `/activate/<token>`, sets a password, and the
      account can log in.
- [ ] `/login/<institution-slug>` shows the institution's name/branding.
- [ ] Forgot-password for that admin sends a link; the link works once and a
      second use is rejected.
- [ ] Admin → Academic Policy saves and survives a reload.
- [ ] Faculty and student logins reach their dashboards.
- [ ] An admin session is rejected after the password is reset elsewhere.
- [ ] Institution A cannot read institution B's data (create two test tenants,
      confirm lists are empty/scoped).

Do not point `npm run test:e2e` or `npm run audit:browser` at production:
both write data. For a pre-release rehearsal, run them locally:

```bash
cd backend && npm run test:e2e:local    # 528 checks, in-memory MongoDB
cd frontend && npm run audit:browser    # 57 checks, real Chrome
```

---

## 10. Monitoring and operations

- **Uptime:** monitor `GET /api/health`; alert if non-200 or `database != "up"`.
  This is a liveness check, not a full dependency check (SMTP/AI are not probed).
- **Logs:** application logs redact activation/reset tokens as
  `/activate/[redacted]` and `/reset-password/[redacted]`. Never log request
  bodies or environment values. Both hosts should retain logs for incident
  review.
- **Audit trail:** security-relevant actions (institution status changes,
  role/permission changes, account activation/deactivation, password resets by
  a super admin, emergency controls) are recorded by `auditLogger` and visible
  in Super Admin → Activity Log / Security Center.
- **Backups:** enable Atlas continuous backups or scheduled snapshots. Test a
  restore into a staging database at least once before launch.
- **Secrets:** rotate JWT secrets only with a planned sign-out of all users
  (rotation invalidates access and refresh tokens). Rotate SMTP and database
  credentials through the host dashboards; never in the repository.
- **HTTPS:** enforce HTTPS on both hosts. HSTS is sent by Helmet; do not
  disable it or serve the frontend over plain HTTP.

---

## 11. Rollback

1. **Frontend:** Vercel → Deployments → previous successful deployment →
   *Promote to Production*. The build is immutable; no rebuild is needed.
2. **Backend:** Render → Deploys → previous successful deploy → *Rollback*.
   Confirm `/api/health` returns `database: "up"`.
3. **Database:** schema changes in this release are additive (slug, activation
   and reset-token fields, indexes). An older backend can run against the newer
   schema. If a rollback requires restoring data, restore the pre-deploy Atlas
   snapshot into a **new** database, verify it, then repoint `MONGO_URI`.
4. After any rollback, re-run §9 smoke tests. Re-deploy the fixed version only
   after the cause is understood.

---

## 12. Known limitations

- Rate limiting is per process and in-memory; a restart clears counters and a
  multi-instance deployment does not share them.
- There is no enforced concurrent-session limit or idle timeout beyond the
  access/refresh token lifetimes.
- `/api/health` does not verify SMTP deliverability, Cloudinary, or Anthropic.
- AI endpoints return `503` when `ANTHROPIC_API_KEY` is unset; uploads fail
  without Cloudinary credentials.
- The frontend has two moderate `react-router` advisories; the fix requires a
  breaking upgrade to v7 and is not applied in this release.
- In-memory test suites (`test:e2e:local`, `audit:browser`) are local-only and
  must never be run against production data.
- Institution branding/logo retrieval depends on uploaded URLs; a missing image
  URL falls back to the default mark rather than blocking login.

---

## 13. Go-live checklist

- [ ] Deployed commit is committed and tagged (no uncommitted changes).
- [ ] `NODE_ENV=production` and all §3.1 variables set on the API host.
- [ ] `VITE_API_BASE_URL` set for the production build and a fresh build ran.
- [ ] `CLIENT_ORIGIN` contains exactly the production frontend origin(s).
- [ ] HTTPS is active on both hosts; cookie flags verified.
- [ ] `MONGO_URI` points at the production database; backups enabled.
- [ ] Slug migration dry run and `--apply` completed; indexes verified.
- [ ] SMTP verified with a real invitation and a real password reset.
- [ ] `GET /api/health` returns `database: "up"`.
- [ ] All §9 smoke tests pass, including two-tenant isolation.
- [ ] Bootstrap passwords changed and stored in a password manager.
- [ ] Error monitoring/log retention configured on both hosts.
- [ ] Rollback target identified on both hosts.
