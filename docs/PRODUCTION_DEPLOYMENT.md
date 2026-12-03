# Towsoth Edu — Production Deployment Guide

This guide covers deploying **Towsoth Edu** (Express/Mongoose backend + React/Vite frontend) to production (e.g. Render + Vercel) and verifying the deployment.

---

## 1. Architecture Overview

| Component | Technology | Recommended Host | Notes |
|---|---|---|---|
| **Frontend** | React 18 + Vite 6 + TailwindCSS v4 | Vercel (or static CDN) | Single-page app with `frontend/vercel.json` rewrite to `index.html` |
| **Backend** | Node.js + Express 4 + Mongoose 8 | Render (single instance) | Rate limiting & 30 s institution status cache are in-memory per process; run a single backend instance |
| **Database** | MongoDB 7+ | MongoDB Atlas | Dedicated production cluster with automated backups |
| **Email** | Nodemailer (SMTP) | Any transactional SMTP (Resend, SES, SendGrid, Postmark) | Required in production; server refuses to start without SMTP |
| **File Storage** | Cloudinary (optional) | Cloudinary | Required if content uploads use cloud storage |
| **AI Features** | Anthropic SDK (optional) | Anthropic API | Required for AI assistant / analytics insights / career insights |

### Institution Login URLs
Institution-branded login uses path-based routing (`https://<frontend-domain>/login/<institution-slug>`), which requires no wildcard DNS. See [INSTITUTION_ADMIN_DEPLOYMENT.md](./INSTITUTION_ADMIN_DEPLOYMENT.md) for slug and activation token details.

---

## 2. Startup Security Guard (`backend/utils/configCheck.js`)

When `NODE_ENV=production`, the backend **refuses to start** if any of the following fail:
- `MONGO_URI` is missing.
- `APP_URL` or `CLIENT_ORIGIN` is missing, or does not use `https://`.
- `SMTP_HOST`, `SMTP_USER`, or `SMTP_PASS` is missing.
- `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` is missing, shorter than 32 characters, contains placeholder words (`change_this`, `changeme`, `secret`, `example`, `placeholder`), or both secrets are identical.
- `SUPER_ADMIN_PASSWORD` or `MASTER_ADMIN_PASSWORD` is set to the documented demo passwords (`SuperAdmin@123` or `Admin@123`).

---

## 3. Environment Variables

### Backend (`backend/`)

Generate strong 64-byte hex secrets for JWT:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

| Variable | Required in Prod | Example / Notes |
|---|---|---|
| `NODE_ENV` | **Yes** | `production` |
| `PORT` | No | `5000` (or platform-injected `PORT`) |
| `MONGO_URI` | **Yes** | `mongodb+srv://<user>:<pass>@cluster.mongodb.net/towsoth_edu?retryWrites=true&w=majority` |
| `JWT_ACCESS_SECRET` | **Yes** | 64+ char random secret (distinct from refresh secret) |
| `JWT_REFRESH_SECRET` | **Yes** | 64+ char random secret (distinct from access secret) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` |
| `CLIENT_ORIGIN` | **Yes** | Comma-separated exact HTTPS origins, e.g. `https://app.towsoth.edu` (no wildcards) |
| `APP_URL` | **Yes** | Public HTTPS frontend URL, e.g. `https://app.towsoth.edu` (used in activation/reset links) |
| `TRUST_PROXY_HOPS` | **Yes** | `1` behind Render/Vercel/Nginx; `0` if exposed directly |
| `API_RATE_LIMIT` | No | `3000` (requests per IP per 15 min) |
| `SMTP_HOST` | **Yes** | e.g. `smtp.resend.com` |
| `SMTP_PORT` | **Yes** | `587` (or `465` with `SMTP_SECURE=true`) |
| `SMTP_SECURE` | No | `false` for STARTTLS (587), `true` for TLS (465) |
| `SMTP_USER` | **Yes** | SMTP username / API key |
| `SMTP_PASS` | **Yes** | SMTP password / secret |
| `SMTP_FROM_NAME` | No | `Towsoth Edu` |
| `SUPER_ADMIN_NAME` | Initial seed | `Super Admin` |
| `SUPER_ADMIN_EMAIL` | Initial seed | Production super-admin email |
| `SUPER_ADMIN_PASSWORD` | Initial seed | Strong unique password (not `SuperAdmin@123`) |
| `MASTER_ADMIN_NAME` | Initial seed | `Towsoth Admin` |
| `MASTER_ADMIN_EMAIL` | Initial seed | Production master admin email |
| `MASTER_ADMIN_PASSWORD` | Initial seed | Strong unique password (not `Admin@123`) |
| `ANTHROPIC_API_KEY` | Optional | Enables AI features (`sk-ant-...`) |
| `CLOUDINARY_CLOUD_NAME` | Optional | Enables Cloudinary file uploads |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |

> **Important:** `backend/.env` was tracked in early git history. Never reuse any secret that ever appeared in git history.

### Frontend (`frontend/`)

| Variable | Required in Prod | Example / Notes |
|---|---|---|
| `VITE_API_BASE_URL` | **Yes** | Full HTTPS backend API URL including `/api`, e.g. `https://api.towsoth.edu/api` |

---

## 4. MongoDB Setup & Migrations

1. **Provision Cluster:** Create a MongoDB Atlas cluster (M10+ recommended for production) with automated daily snapshots and point-in-time recovery enabled.
2. **Network Access:** Restrict IP access to Render's outbound IPs (or VPC peering).
3. **Seed Default Plans (first deploy only):**
   ```bash
   cd backend && npm run seed
   ```
   This seeds the 3 default plans (`Starter`, `Pro`, `Enterprise`) if none exist.
4. **Slug Backfill (if upgrading existing institutions without slugs):**
   Run dry-run first, then apply:
   ```bash
   cd backend
   node utils/backfillInstitutionSlugs.js --dry-run
   node utils/backfillInstitutionSlugs.js --apply
   ```

---

## 5. Build & Deploy Steps

### Pre-deployment Checks (Run Locally / CI)
```bash
# 1. Verify project & TypeScript
node scripts/ai/verify-project --build

# 2. Run isolated backend E2E suite (527+ checks)
cd backend && npm run test:e2e:local

# 3. Check backend production dependency audit
cd backend && npm audit --omit=dev --audit-level=high
```

### Backend (Render)
- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start` (`node server.js`)
- **Health Check Path:** `/api/health`
- **Instances:** `1` (single-instance topology)

### Frontend (Vercel)
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `build` (configured in `frontend/vite.config.ts`)
- **SPA Routing:** Handled by `frontend/vercel.json` and `frontend/public/vercel.json`.

---

## 6. Post-Deployment Smoke Tests

Run these checks immediately after deploying:

1. **Health Check:**
   ```bash
   curl -fsS https://<api-domain>/api/health
   ```
   Confirm HTTP `200` and database status `connected`.

2. **CORS & Auth Check:**
   - Open `https://<frontend-domain>` in an incognito browser.
   - Confirm `/api/auth/login` works with Super Admin credentials and redirects to `/super-admin/dashboard`.
   - Confirm browser DevTools Console and Network tabs show zero CORS errors and zero 5xx responses.

3. **SMTP & Activation Flow:**
   - Create a test institution in Super Admin → Institutions.
   - Confirm the activation email arrives in the configured inbox, with an `https://<frontend-domain>/activate/<token>` link.
   - Activate the admin account, log in via `/login/<institution-slug>`, and verify role redirect to `/admin/dashboard`.

4. **Password Reset Flow:**
   - Trigger Forgot Password from `/forgot-password` for a non-super-admin account and confirm reset email delivery and token consumption.

---

## 7. Rollback Procedure

1. **Frontend (Vercel):** Promote the previous known-good deployment in the Vercel dashboard (instant edge rollback).
2. **Backend (Render):** Trigger a manual deploy of the previous release commit / Docker image in Render.
3. **Database:** Schema changes in this codebase are additive and backward-compatible. If a bad data migration occurred, restore from the MongoDB Atlas snapshot taken prior to deployment.
4. **Emergency Platform Lockout:** If an active incident occurs before rollback completes, log in as Super Admin and use **Emergency Controls → System Freeze** (blocks all non-Super-Admin writes) or **System Kill Switch** (blocks all non-Super-Admin access).
