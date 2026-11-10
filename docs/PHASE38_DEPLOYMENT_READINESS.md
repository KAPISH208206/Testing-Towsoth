# Phase 38 — Deployment Readiness

**Audit date:** 2026-11-10  
**Scope:** Phase 37 continuation, current working tree, local release
candidate checks, and deployment documentation  
**Deployment status:** No staging or production deployment was performed.

## 1. Changes completed

- Upgraded `react-router-dom` and its transitive `react-router` dependency from
  the vulnerable v6 line to `7.18.5`.
- Removed the obsolete React Router v6 `future` prop from the router entry
  point.
- Removed the video download control and resource-download buttons that had no
  backing download implementation.
- Disabled video discussion submission and added honest read-only messaging
  instead of reporting a fake successful comment.
- Replaced `current-admin` / `Current Admin` audit placeholders with the
  authenticated session's user ID and name in the active Admin contexts.
- Changed revision-plan saving so API failures show an error and do not display
  a success state.
- Corrected stale project-context statements about joining links, Security/AI
  backend coverage, and the router advisory state.
- Confirmed the repository already contains the required comprehensive
  `docs/PRODUCTION_DEPLOYMENT.md` deployment guide.

## 2. Files modified

- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/src/main.tsx`
- `frontend/src/admin/contexts/AdminModeEngine.tsx`
- `frontend/src/admin/contexts/InstitutionBrandingEngine.tsx`
- `frontend/src/student/features/subjects/components/VideoPlayerPage.tsx`
- `frontend/src/student/components/pages/RevisionPlanPage.tsx`
- `docs/AI_CONTEXT.md`

No production database, deployment platform, or external service was modified.

## 3. Security and dependency results

### React Router

The locked v6.30.6 dependency was within the affected range reported by npm
for both:

- GHSA-wrjc-x8rr-h8h6 / CVE-2025-68470
- GHSA-337j-9hxr-rhxg

The dependency was upgraded deliberately to v7.18.5. After the upgrade:

- `cd frontend && npm audit --omit=dev --audit-level=moderate` — **0
  vulnerabilities**
- Full `npm audit --json` — **0 vulnerabilities**

The application still typechecks, builds, and passes the browser crawl after
the upgrade.

### Backend

- `cd backend && npm audit --omit=dev --audit-level=high` — **0
  vulnerabilities**
- Backend syntax check excluding `node_modules` — **passed**
- No new wildcard CORS, secret logging, or unauthorised endpoint was added.

## 4. Verification results

| Check | Result |
|---|---|
| `node scripts/ai/check-environment` | Passed |
| `node scripts/ai/verify-project` | Passed |
| `cd frontend && npm run typecheck` | Passed, 0 errors |
| `cd frontend && npm run build` | Passed |
| `cd backend && npm run test:e2e:local` | Passed, **528/528** |
| `cd frontend && npm audit --omit=dev --audit-level=moderate` | Passed, 0 vulnerabilities |
| `cd backend && npm audit --omit=dev --audit-level=high` | Passed, 0 vulnerabilities |
| `cd frontend && npm run audit:browser` | Passed, **57/57** |
| Browser console errors | None recorded |
| Browser failed API responses | None recorded |
| Mobile browser checks | Passed for Student at 375px in the existing crawl |
| `git diff --check` | Passed |

The browser audit used an ephemeral MongoDB instance, local backend/frontend
processes, and a test mail sink. It is not evidence that a deployed staging
environment is operational.

## 5. External integrations

Not verified in this environment:

- MongoDB Atlas production/staging connectivity and restore.
- Live SMTP delivery, sender authentication, and HTML rendering.
- Cloudinary upload/delete against a real account.
- Anthropic API calls with a real key.
- Render deployment and health checks.
- Vercel deployment and preview-origin CORS configuration.

The configuration paths and startup guards are documented in
`docs/PRODUCTION_DEPLOYMENT.md`. These require environment credentials and
explicit operator action.

## 6. Remaining blockers and limitations

### Release blockers requiring external action

1. Create separate staging credentials and databases.
2. Configure staging Render and Vercel services.
3. Configure exact HTTPS `CLIENT_ORIGIN` and `APP_URL`.
4. Configure SMTP and verify invitation/password-reset delivery.
5. Run the slug migration dry-run and approved apply operation in staging.
6. Verify Atlas indexes, backup, restore, and rollback.
7. Execute the staging smoke-test checklist.

### Non-blocking follow-up work

- Several active Admin/Super Admin screens still use native
  `alert`/`confirm`/`prompt` dialogs. They do not fabricate successful API
  operations, but should be migrated to the application's dialog/toast
  components for UX consistency.
- Question-bank and syllabus-management product work remains incomplete.
- Assessment weightage UI and some institution-template wording/generalization
  work remain.
- Full server-side pagination and a frontend unit-test runner remain future
  work.
- The backend rate limiter is process-local; horizontal scaling requires a
  shared store.

## 7. Staging deployment instructions

Before any deployment, provide and approve:

- Staging MongoDB URI and database name.
- Staging Render service and environment variables.
- Staging Vercel project and `VITE_API_BASE_URL`.
- SMTP test account and verified sender.
- Optional Cloudinary and Anthropic staging credentials.
- Approved migration window and rollback owner.

Then follow `docs/PRODUCTION_DEPLOYMENT.md` in this order:

1. Create the staging database and backup point.
2. Deploy the backend to Render.
3. Verify `/api/health`.
4. Run the slug migration dry-run, then apply after review.
5. Deploy the frontend to Vercel.
6. Run authentication, invitation, activation, recovery, role, isolation,
   content, academic-policy, timetable, and email smoke tests.
7. Record failures and evidence before considering production.

## 8. Production instructions and rollback

Production must use a separate database, secrets, SMTP account, and frontend
origin. Do not reuse staging credentials or run `npm run seed` in production.
Take an Atlas snapshot before applying any migration. Deploy an immutable,
reviewed commit rather than the uncommitted working tree.

Rollback is a redeploy of the previous known-good backend/frontend commit.
Review schema compatibility before rolling back code across a migration.
After rollback, rerun health, authentication, session, tenant-isolation, and
email smoke tests. Authentication secret changes can invalidate existing
sessions and must be communicated.

## 9. Final verdict

**READY AFTER EXTERNAL CONFIGURATION**

The local release candidate is clean: dependency advisories are resolved,
build/type checks pass, the backend suite passes 528/528, and the four-panel
browser crawl passes 57/57. The project is not yet a verified staging or
production deployment because the required external services, database
backup/restore, and hosting smoke tests have not been executed.
