# docs/AI_CONTEXT.md — Towsoth Edu Project Memory

Verified technology context for every AI agent. Read this before investigating the
repository. Update only when a change is confirmed by evidence (see AGENTS.md §10).

---

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite 6, TailwindCSS v4, React Router v6 |
| UI primitives | Radix UI, Lucide React, Recharts, Sonner (toasts) |
| Data fetching | TanStack React Query v5 + custom `api` client |
| Backend | Node.js, Express 4, CommonJS modules |
| Database | MongoDB via Mongoose 8 |
| Auth | JWT (access token in memory + Authorization header, refresh token in httpOnly cookie) |
| Email | Nodemailer (dev: logs to console; prod: SMTP via env vars) |
| File storage | Cloudinary (optional) |
| AI integration | Anthropic SDK (`@anthropic-ai/sdk`) |
| Deployment | Frontend → Vercel; Backend → Render (inferred from config files) |

---

## Directory Map

```
/
├── AGENTS.md                  ← engineering constitution (read first)
├── docs/AI_CONTEXT.md         ← this file
├── docs/PRODUCTION_DEPLOYMENT.md ← deploy, migration, smoke tests, rollback
├── .agents/skills/            ← shared skill library (7 skills)
├── scripts/ai/                ← deterministic dev scripts
├── CLAUDE.md                  ← Claude Code adapter → AGENTS.md
├── .cursor/rules/towsoth.mdc  ← Cursor adapter → AGENTS.md
├── .github/copilot-instructions.md ← Copilot adapter → AGENTS.md
├── backend/
│   ├── server.js              ← Express entry point, port 5000
│   ├── controllers/           ← one file per domain
│   ├── routes/                ← one file per domain
│   ├── models/                ← Mongoose schemas (40+ models)
│   ├── middleware/            ← authMiddleware, errorMiddleware, sanitize, rateLimits
│   ├── utils/                 ← apiResponse, auditLogger, emailService, jwtHelper,
│   │                             institutionScope, bootstrapAccounts, seeder, etc.
│   ├── validators/            ← express-validator chains
│   ├── db/connectDB.js
│   └── tests/                 ← e2e-api.mjs, question-bank.test.js
└── frontend/
    ├── src/
    │   ├── App.tsx            ← root router (one login → /student|/admin|/super-admin|/faculty)
    │   ├── auth/              ← LoginScreen, SessionContext, auth.ts, ChangePassword
    │   ├── services/          ← apiClient.ts (shared), institutionProfile, csv, grading
    │   ├── student/           ← student panel (App.tsx + features/hooks/services/…)
    │   ├── admin/             ← admin panel
    │   ├── superadmin/        ← super admin panel
    │   └── faculty/           ← faculty panel (dashboard, subjects, assessments, attendance, reports, AI)
    ├── vite.config.ts         ← port 3000, proxy /api → localhost:5000
    └── public/vercel.json     ← SPA rewrite rule for Vercel
```

---

## Authentication Flow

1. `POST /api/auth/login` → returns `{ accessToken, user, role, redirectTo }` + sets
   httpOnly `refreshToken` cookie.
2. Frontend stores `accessToken` in memory (sessionStorage key `towsoth_session`).
3. Every API call sends `Authorization: Bearer <accessToken>`.
4. On 401, `apiClient.ts` automatically calls `POST /api/auth/refresh` (cookie-based)
   to get a new access token, then retries the original request.
5. `protect` middleware validates the token, checks role, checks institution status
   (30 s cache), checks `mustChangePassword`, checks system freeze/kill state.
6. `requireRole(...roles)` enforces RBAC. Four convenience exports:
   `requireStudent`, `requireFaculty`, `requireAdmin`, `requireSuperAdmin`.
7. `super_admin` is exempt from institution-status checks and system freeze/kill guards.

---

## API Structure

| Prefix | Auth | Purpose |
|--------|------|---------|
| `/api/auth` | public / bearer | login, refresh, logout, me, change-password |
| `/api/public` | none | student self-enroll via joining link |
| `/api/super-admin` | super_admin | institutions, platform users, plans, audit logs |
| `/api/admin/data` | admin+ | read-only data feed for admin DataContext |
| `/api/admin` | admin+ | write: streams, batches, subjects, students, faculty |
| `/api/student/*` | student | dashboard, subjects, topics, tests, planner, etc. |
| `/api/faculty` | faculty+ | faculty-specific endpoints |
| `/api/messages` | bearer | messaging |
| `/api/notifications` | bearer | notifications |
| `/api/institution` | bearer | institution profile |
| `/api/health` | none | health check |

---

## Backend Conventions

- All responses use `sendSuccess(res, data, message, statusCode)` /
  `sendError(res, statusCode, message)` from `utils/apiResponse.js`.
- Audit trail: use `auditLogger` from `utils/auditLogger.js` for super-admin actions.
- Institution scoping: use `utils/institutionScope.js` to filter queries by institution.
- Password policy: `utils/passwordPolicy.js`.
- Email: `utils/emailService.js` — dev mode logs to console with `📧 [EMAIL — DEV MODE]`.
- JWT: `utils/jwtHelper.js` — `signAccessToken`, `signRefreshToken`, `verifyAccessToken`.

---

## Frontend Conventions

- API calls: `api.get/post/put/patch/delete` from `src/services/apiClient.ts`.
- Session: `useSession()` hook from `src/auth/SessionContext.tsx`.
- Toasts: `sonner` — `toast.success()`, `toast.error()`.
- Styling: TailwindCSS v4 utility classes. Design tokens use hex literals (e.g.
  `text-[#1f2937]`, `bg-[#1e40af]`). No separate CSS variables file.
- Path alias `@` resolves to `src/student/` (student app internal use).
- Path alias `@auth` resolves to `src/auth/`.

---

## Build & Test Commands

```bash
# Backend
cd backend && npm run dev          # nodemon, port 5000
cd backend && npm run seed         # seed 3 default plans
cd backend && npm run test:e2e     # requires NODE_ENV=test + MONGO_TEST_URI
cd backend && npm run test:e2e:local  # self-contained: in-memory MongoDB + test mail sink

# Frontend
cd frontend && npm run dev         # Vite, port 3000
cd frontend && npm run build       # production build → frontend/build/
cd frontend && npm run typecheck   # tsc --noEmit
cd frontend && npm run audit:browser  # Playwright crawl of all four panels (needs ports 3000/5000 free)

# AI engineering scripts (Node.js, no extra deps)
node scripts/ai/check-environment  # verify dev environment
node scripts/ai/inspect-database   # list all models, fields, refs (no DB connection)
node scripts/ai/verify-project     # typecheck + structure check
node scripts/ai/verify-project --build  # also runs production build
```

---

## Known Limitations & Gaps

- Faculty panel frontend exists and is crawled end to end (dashboard, subjects, assessments, attendance, reports, communication, AI assistant); it is no longer a placeholder.
- No "Add Stream" / "Add Batch" / "Add Subject" buttons in Admin UI — endpoints exist,
  no UI wired yet (`POST /api/admin/streams`, `/api/admin/batches`).
- Super Admin Billing, Governance, Compliance, and infrastructure System Logs
  remain intentionally limited where no corresponding billing/observability
  backend exists; Security Center and AI Control Center use their implemented
  security-event/usage endpoints.
- Student joining-link self-enrollment is backed by public enrollment endpoints
  and is covered by the backend E2E suite.
- No frontend unit-test runner is configured; `npm run audit:browser` is a Playwright smoke crawl, not a unit suite.
- Rate limiting uses an in-memory store (per process), and institution status is cached in memory per process: a single backend instance is the supported topology.
- React Router is on the patched v7 line; route compatibility must be rechecked
  after future dependency upgrades.
- GitHub Copilot does not natively discover `.agents/skills/` — skills must be
  referenced explicitly by path in prompts.

---

## Architectural Decisions (confirmed)

- Institution administrators are provisioned with an immutable globally unique
  `institutionUserId`, hashed single-use activation tokens, and a route-based
  branded login URL (`/login/:institutionSlug`). Institution slugs and admin
  activation fields are additive schema changes; existing accounts remain
  active and email login remains backward compatible.
- Single login screen routes all roles — no separate login pages per role.
- Self-service password recovery is available to institution admins, faculty and students; `super_admin` is deliberately excluded and resets others through the super-admin users endpoint.
- Activation/reset tokens travel in the URL path; Morgan logs them redacted as `/activate/[redacted]` and `/reset-password/[redacted]`.
- Production startup refuses to boot without `MONGO_URI`, `APP_URL`, `CLIENT_ORIGIN`, SMTP credentials, strong distinct JWT secrets, and HTTPS origins (`utils/configCheck.js`).
- Access token in memory only (never localStorage) to mitigate XSS token theft.
- CORS: explicit origin allowlist only — no wildcard for credentialed requests.
- Institution status cached 30 s in middleware to avoid per-request DB lookups.
- `super_admin` is always exempt from freeze/kill guards — preserves recovery path.
- Frontend proxy (`/api → localhost:5000`) used in dev; same-origin in production.
- No migration framework — schema changes must be backward compatible or have a
  manual one-time migration script in `backend/utils/`.

---

## Previously Failed Approaches

_(Add entries here when an approach is confirmed to fail, to prevent future repetition.)_

---

## Reusable Patterns

**New admin write endpoint:**
Add route to `adminWriteRoutes.js`, handler to `adminWriteController.js`,
protect with `protect + requireAdmin`. Scope all queries to `req.user.institutionId`.

**New super-admin endpoint:**
Add to `superAdminRoutes.js` + `superAdminController.js`,
protect with `protect + requireSuperAdmin`, log with `auditLogger`.

**New student endpoint:**
Add to appropriate `student_*Routes.js` + controller,
protect with `protect + requireStudent`.

**New frontend API call:**
Use `api.post<T>('/path', payload)` from `src/services/apiClient.ts`.
Handle errors with `toast.error(err.message)`. Keep modal open on validation errors.

**Sending email:**
Use `emailService.js` — never raw nodemailer. Dev mode auto-logs to console.
