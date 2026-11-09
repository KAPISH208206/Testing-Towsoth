# Phase 37 — Current-State Full Repository Audit

**Audit date:** 2026-11-09  
**Auditor:** Repository audit from the current working tree  
**Scope:** `backend/`, `frontend/src/`, deployment/configuration files, tests,
documentation, and current uncommitted changes  
**Baseline:** branch `main`, with the existing uncommitted work preserved

This phase supersedes estimates based only on earlier phase notes. Findings
below are based on the code currently present and on commands run during this
audit.

---

## 1. Audit evidence

### Repository inventory

| Surface | Current count |
|---|---:|
| Backend route files | 26 |
| Route declarations | 191 |
| Controllers | 36 |
| Mongoose models | 44 |
| Frontend TypeScript/TSX files under `src/` | 578 |
| Current modified files | 31 |
| Current untracked implementation files | 4 |

The repository is a multi-panel Express/Mongoose + React/Vite application, not
an unfinished scaffold. The current uncommitted work is concentrated around
institution-admin identity, activation, recovery, templates, academic policy,
security events, and deployment support.

### Commands run

| Check | Result |
|---|---|
| `node scripts/ai/check-environment` | Passed |
| `node scripts/ai/verify-project` | Passed |
| `cd frontend && npm run typecheck` | Passed, 0 TypeScript errors |
| `cd frontend && npm run build` | Passed, Vite 6 production build |
| Backend JavaScript syntax verification | Passed through repository verifier |
| `cd backend && npm audit --omit=dev --audit-level=high` | Passed, 0 vulnerabilities |
| `cd frontend && npm audit --omit=dev --audit-level=high` | Failed audit gate: 2 moderate React Router advisories |
| `cd backend && npm run test:e2e:local` | **Passed, 527/527 checks** |

The local E2E runner used an ephemeral MongoDB instance and test mail log. It
did not use production data.

The earlier root-level `npm run` attempts were invalid because this repository
has no root `package.json`; they are not code failures.

---

## 2. Confirmed complete or substantially complete

### A. Core architecture

- Express backend and React/Vite frontend are wired and buildable.
- Four application surfaces are present: Super Admin, Institution Admin,
  Faculty, and Student.
- API routing, controllers, models, middleware, validators, shared API client,
  session context, institution profile context, and template utilities are
  implemented.
- Backend route authorization and tenant-scoping patterns are in place.

### B. Authentication and account lifecycle

Fresh E2E groups passed for:

- Email login.
- Institution-admin institutional ID login.
- Invalid credentials and blocked/pending accounts.
- Institution identity in authentication responses.
- Activation links.
- Password recovery for existing and non-existing accounts.
- Invalid, expired, and reused token behavior.
- Session invalidation after password changes/resets.
- Faculty and student password recovery.
- Super Admin primary-administrator controls.
- Refresh rotation, replay handling, logout, and authorization sweeps.

The implementation includes:

- Hashed activation and reset tokens.
- Expiry and single-use checks.
- Dummy-hash timing protection for unknown accounts.
- Refresh-token hashing and rotation.
- Session invalidation timestamps.
- Production configuration checks.
- Explicit CORS and rate limiting.

### C. Institution identity and onboarding

- `institutionUserId` is immutable, sparse-unique, and validated against the
  `TOW-<ABBR>-ADM-001` convention.
- Institution slugs are generated for new institutions.
- Existing institutions have a dry-run/apply slug backfill script.
- Duplicate slug races are retried and verified.
- Branded login route and institution branding retrieval are implemented.
- Pending activation accounts are rejected at login.
- Invitation/resend/reset/primary-admin controls are covered by the current
  E2E suite.

### D. Institution templates and academic policy

- Institution types map to templates and terminology.
- Academic policy supports grading scale, pass percentage, attendance minimum,
  and rankings.
- Profile loading is shared across Admin, Faculty, and Student surfaces.
- Admin academic-policy UI exists and is wired to the backend.
- Template-aware validation exists for streams/programmes, batches, subjects,
  grading, attendance, goals, rankings, and career catalogue behavior.

### E. Backend business functionality

The current E2E suite covers and passes institution creation, plans, streams,
batches, subjects, students, faculty, staff, assignments, timetable,
content, branding, joining links, public enrollment, faculty grading and
attendance, data feed scoping, student endpoints, messages, notifications,
system controls, deletes/cascades, and authorization.

### F. Frontend quality baseline

- TypeScript check passes with zero errors.
- Production frontend build passes.
- The four panel entry points and role redirects are wired.
- Current auth pages include branded login, activation, forgot-password, and
  reset-password surfaces.
- Admin academic policy page is present.
- The build contains real panel modules rather than only placeholders.

---

## 3. Remaining work and blockers

## P0 — Must resolve before a production-readiness verdict

### 3.1 Frontend dependency vulnerability gate

`npm audit --omit=dev --audit-level=high` in `frontend/` reports two moderate
advisories in `react-router` / `react-router-dom`. The available automatic fix
requires a breaking upgrade to React Router 7, so this needs an intentional
compatibility review and targeted upgrade, not an unreviewed `--force`.

**Status:** open.

### 3.2 Production deployment document is missing

The requested `docs/PRODUCTION_DEPLOYMENT.md` does not exist. The existing
`docs/INSTITUTION_ADMIN_DEPLOYMENT.md` covers only part of the Render/Vercel
setup. The missing document must cover architecture, environment variables,
MongoDB setup and migration, SMTP, HTTPS/domains, health checks, smoke tests,
rollback, and post-deployment verification.

**Status:** open.

### 3.3 External production configuration is not verified

The following cannot be claimed as operational from this local audit:

- Production MongoDB connectivity and backup/restore.
- Real SMTP delivery and HTML rendering.
- Cloudinary uploads.
- Anthropic AI calls with production credentials.
- Render/Vercel deployment behavior.
- Production HTTPS/CORS values.

The code has configured and unconfigured paths, but those external paths need
environment-specific verification.

**Status:** code paths present; operational verification open.

## P1 — Real behavior still incomplete or misleading

### 3.4 Video player contains fabricated behavior

`frontend/src/student/features/subjects/components/VideoPlayerPage.tsx`
still displays an alert saying video download would happen “in a real
implementation” and reports a comment as posted without a persistence API.

**Required decision:** implement download/comment persistence or remove/hide
the controls. Do not leave success-shaped fake behavior.

### 3.5 Browser interaction dialogs remain

Production UI still uses native `alert`, `confirm`, and `prompt` in multiple
loaded areas, including:

- Super Admin emergency controls.
- Admin branding and content management.
- Admin staff/student management.
- Joining-link actions.
- Timetable management.
- Student revision plan.

These are not build blockers, but they are inconsistent with the application
toast/dialog system and create an incomplete UX audit result.

**Status:** open.

### 3.6 Incomplete identity in admin audit contexts

`InstitutionBrandingEngine.tsx` and `AdminModeEngine.tsx` still contain
`current-admin` / `Current Admin` TODO values. If those contexts are active in
production, audit records can carry placeholder actor identity.

**Required action:** use the authenticated session identity or remove the
unused audit path. Verify whether these contexts are loaded before changing
them.

### 3.7 Current documentation is stale

`docs/AI_CONTEXT.md` and `README.md` still describe Faculty as a placeholder,
joining links as UI-only, and several Super Admin sections as mock-only. The
current code and E2E suite show those statements are no longer accurate.

**Status:** documentation correction required.

## P2 — Product/generalization backlog

These are not all deployment blockers, but they remain incomplete relative to
the full finalization mission:

1. Replace fixed/sample test questions with a real faculty-managed question
   bank, or disable “Start test” where no valid bank exists.
2. Add institution-scoped syllabus/unit/topic management instead of generated
   placeholder topics.
3. Add assessment weightage controls and validation/warnings in the Faculty UI.
4. Finish institution-policy-driven Admin grading, GPA, attendance, and risk
   calculations wherever hard-coded thresholds remain.
5. Complete template-specific labels and assessment names across Admin and
   Faculty.
6. Add student/faculty timetable views and expose faculty-created assessments
   in student upcoming tests.
7. Support the remaining content types that student pages expose, or hide
   student sections that cannot be populated.
8. Add Admin and Super Admin notification workflows where the UI claims them.
9. Replace remaining native dialogs with application dialogs/toasts.
10. Finish responsive/mobile audit work, especially wide Admin/Super Admin
    tables and grids.
11. Add server-side pagination/search for large user, student, faculty, audit,
    and activity collections.
12. Add frontend unit tests. Vitest is still not configured.
13. Decide what the Student experience means for training, vocational,
    corporate, and non-exam institutions; current content remains partly
    exam-preparation oriented.
14. Decide whether Admin/Super Admin inbox UI is required; the backend message
    capability exists but those inboxes are not complete.

## P3 — Cleanup and maintainability

- Remove or quarantine dead/unloaded source files that still contain fake
  behavior, rather than counting their existence as implemented functionality.
- Resolve remaining TODO/HACK markers after confirming whether each file is
  reachable.
- Add a route/API contract checker to the normal validation workflow if the
  existing audit script is not already maintained.
- Keep phase and architecture documentation synchronized with the current
  implementation.

---

## 4. Acceptance matrix

| Mission area | Current verdict |
|---|---|
| Institution admin identity | Implemented and covered by 527/527 E2E |
| Activation lifecycle | Implemented and covered by current E2E |
| Password recovery | Implemented and covered by current E2E |
| Super Admin identity controls | Implemented and covered by current E2E |
| Existing-institution slug migration | Script present; live production migration not run |
| Email delivery | Development/test path verified; real SMTP not verified |
| Tenant isolation/RBAC | Implemented and covered by authorization/scoping E2E |
| Frontend type safety | Passed |
| Frontend production build | Passed |
| Backend syntax | Passed through repository verification |
| Backend E2E | 527/527 passed locally |
| Dependency security | Backend clean; frontend has 2 moderate advisories |
| Browser audit | Not rerun as part of this Phase 37 code audit |
| Mobile audit | Not completed |
| Production deployment configuration | Partially documented; full deployment doc missing |
| Backup/recovery | Not verified |
| Full removal of fake/dead UI behavior | Not complete |

---

## 5. Phase 37 conclusion

The repository is **functionally mature and locally verifiable**, with the
current backend lifecycle and authorization work stronger than the older phase
notes indicate. The fresh local suite passes **527/527**, and the frontend
typecheck/build are clean.

It is **not yet ready for an unconditional production-deployment verdict**.
The immediate blockers are the frontend dependency advisories, missing full
production deployment documentation, and unverified external services. The
most important product-quality gaps are still fake video/comment behavior,
native dialogs, stale documentation, and the generalization backlog listed
above.

**Phase 37 verdict: READY AFTER EXTERNAL CONFIGURATION AND REMEDIATION.**

