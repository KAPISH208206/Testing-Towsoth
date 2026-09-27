# Towsoth Edu — Forensic Audit, Repair & Verification Report

**Scope:** the whole repository — `backend/` (Express 4 + Mongoose 8) and `frontend/` (Vite 6 + React 18 + TypeScript, four apps: Super Admin, Institution Admin, Faculty, Student).
**Test environment:** isolated database `towsoth_edu_audit` on a local MongoDB (backend on port 5055, frontend on 3055). The real `towsoth_edu` database was never touched.
**Supersedes:** `AUDIT_REMAINING_WORK.md` (an older checkpoint).

## Final verification (last run)

| Check | Result |
|---|---|
| End-to-end API suite `backend/tests/e2e-api.mjs` (every backend route, RBAC sweeps, tenant isolation, business logic) | **436 / 436 passed** |
| Route coverage (suite fails if any backend route is not exercised) | **175 / 175 routes exercised** |
| Anonymous sweep — every protected route returns 401 without a token | passed |
| Role sweeps — admin/faculty/student get 403 on every route of other roles | passed (8 sweeps) |
| TypeScript `tsc --noEmit` (whole frontend) | **0 errors** (was 88) |
| Production build `npm run build` | passes |
| Frontend ↔ backend contract check (every frontend API call has a backend route) | **0 missing** (198 calls, 175 routes) |
| Browser crawl, every page + every non-destructive button (Playwright/Edge) | Super Admin 15 pages / 36 buttons, Admin 23 / 82, Faculty 8 / 15, Student 24 / 90 — **no console errors, failed requests or crashes** |

How to rerun: start the backend against a disposable database, then
`cd backend && E2E_BASE=http://localhost:5055/api E2E_ORIGIN=http://localhost:3055 npm run test:e2e`. Never point it at production data.

---

## A. Architecture Summary

- **Backend** (`backend/server.js`): one Express app. Middleware order: `checkConfig()` (refuses to start in production with placeholder secrets/default passwords) → `trust proxy` → helmet → exact-origin CORS → JSON body limit 1 MB → `sanitizeRequest` (strips `$`/`.` keys) → global `/api` rate limit → routers. Routers are mounted per role: `/api/auth`, `/api/public` (joining links), `/api/super-admin`, `/api/admin/data` (reads) + `/api/admin` (writes), `/api/faculty`, `/api/student/*`, `/api/messages`, `/api/notifications`.
- **Auth** (`utils/jwtHelper.js`, `utils/session.js`, `middleware/authMiddleware.js`): 15-minute access token (HS256, `type` + `iatMs` claims) + 7-day refresh token in an HttpOnly cookie scoped to `/api/auth`. Refresh tokens are stored hashed (SHA-256) and rotated on every refresh; reuse after a 60 s grace window revokes every session of the account. `protect()` checks the account is usable, sessions not invalidated, institution active (30 s cache), forced password change, and freeze/kill switch.
- **Tenancy** (`utils/institutionScope.js`): every institution-owned document carries `institutionId`; admins/faculty/students are filtered to their own institution (`institutionFilter`, `sameInstitution`, `studentContentScope`). Super Admin is platform-level.
- **Frontend** (`frontend/src`): `App.tsx` restores the session and routes by role to `superadmin/`, `admin/`, `faculty/`, `student/`. Shared auth in `auth/` and `services/apiClient.ts` (single-flight refresh, session-end hooks). The Student app uses react-router; the others use page-key navigation. Data: React Query (student), context providers (admin/SA/faculty).

## B. Frontend Audit

Evidence: tsc, the contract checker, and the browser crawler (screenshots of every page).

- **Crashes / broken pages fixed:** Messages page crash (bad import), Recent Results broken, Faculty Rating and Staff Performance calling non-existent endpoints (TypeError), Learning Hub skeleton never ending, a page crash killing the whole admin app (page-level error boundary added).
- **Fabricated data removed or made real** (the audit rule "no fake data"): admin mock-data fallback; Super Admin Security events/policies; Assessments page; question-bank stats; student leaderboard, challenges, peer insights, goals, analytics, fix plans; career "success probability" and rank predictions; hard-coded academic session; hard-coded "Coaching Institute" label.
- **Dead controls fixed:** Super Admin user actions (reset password, suspend, force logout, export, filters); admin Activate/Deactivate; header search (student); AI-insight buttons; notification links now open the right page in student and faculty apps; Change Password added to student and faculty apps.
- **Every modal and row menu now closes with Escape** (Super Admin, Admin, Faculty, Student). Before, an open overlay blocked the whole app until reload.
- TypeScript: 88 → 0 errors; several type errors were hiding real runtime bugs (listed in K).

## C. Backend Audit

- Every 5xx now returns a generic message through `sendServerError` (ValidationError/CastError → 400, duplicate key → 409). Before, ~150 handlers echoed `err.message`, including Mongo index names and a refresh-token value.
- Mass-assignment removed: every update uses an explicit field whitelist (`utils/pick.js`).
- Validation added at every write: dates, ranges, enums, string lengths, URL schemes (no `javascript:`/`data:` links), hex colours, file types.
- New endpoints (all covered by the e2e suite): `/api/student/results`, `/progress`, `/peer-insights`, `/tests/fix-plans` (+ `/:id/complete`), `/preferences`; `/api/admin/institution/branding`; `/api/super-admin/security/events`, `/security/policies`.

## D. Database Audit

- Added `institutionId` to Content and Assessment; scoped queries for Assessment/Mark/Research that previously matched every institute (AUD-022).
- New collection `SecurityEvent` with a 90-day TTL index and `{severity, createdAt}` / `{type, createdAt}` indexes.
- New fields: `platformSuspended` (Student/Faculty/Admin), `preferences` (Student), `sessionsInvalidatedAt` and `mustChangePassword` (all account models), hashed `token` + `rotatedAt`/`startedAt` on refresh tokens.
- Institution `type` now accepts 11 kinds of provider (see H). Existing documents remain valid.
- Cascades: deleting a student/faculty removes their marks, attendance, tasks, assignments, timetable entries and sessions (AUD-031).

## E. Authentication Audit

Traced flow `POST /api/auth/login`:
→ validator rejects non-string/operator input (400)
→ account lookup across roles, same bcrypt cost for unknown emails (no timing enumeration)
→ blocked-account and institution-status checks
→ security event recorded on failure
→ session issued (hashed refresh token, cookie `HttpOnly; SameSite; path=/api/auth`)
→ user payload incl. institution name
→ frontend stores session, redirects by role. **STATUS: WORKING** (e2e: login, case-insensitive email, wrong password, unknown email, NoSQL operators, 3 concurrent logins, refresh rotation, grace-window reuse, forged cookie, logout, replay → all sessions revoked).

- Temporary passwords are random and must be changed at first sign-in (server-enforced `PASSWORD_CHANGE_REQUIRED`).
- Password change/reset and force-logout invalidate existing access tokens immediately (`iatMs` vs `sessionsInvalidatedAt`).
- New this round: the browser only probes `/auth/refresh` when it has signed in before (no 401 noise for every visitor).

## F. RBAC Audit

- Role sweeps in the e2e suite call every route of each role with the wrong role's token and require 403 (8 combinations, all pass). Anonymous sweep requires 401 on every protected route.
- **Admin never sees Super Admin activity** (new, AUD-069):
  - Super Admin audit entries are platform-level (`utils/auditLogger.js` forces `institutionId: null` for super_admin actors).
  - The admin feed (`adminDataController.getRecentActivity`) excludes super_admin actors always, and an admin without an institution sees only their own actions.
  - The institution profile an admin receives is whitelisted (no `modifiedBy`, `adminEmail`, timestamps).
  - Verified by e2e group "Visibility: admin can't see Super Admin actions" (9 checks).
- **Platform suspension can't be undone by an institution** (new, AUD-074): Super Admin suspend sets `platformSuspended`; admins see only "Inactive", get 409 if they try to activate, and never receive the flag. Verified by 8 e2e checks.

## G. Integration Audit

- Contract checker (`frontend/src` calls vs Express route table): **0 frontend calls without a backend route**. 5 backend routes have no UI caller (refresh is called via raw `fetch`; the others are API-only and tested).
- Response-shape mismatches fixed:
  - plans `_id` vs `id` (AUD-060)
  - student `isActive` vs `status` (AUD-064)
  - `data.results` vs `data.tests`
  - `/student` prefix missing on test calls
  - institution type case (AUD-070)

## H. Business Logic Audit (expected vs actual)

| Flow | Before | After (verified) |
|---|---|---|
| Super Admin creates an institution via the wizard | every submission 400 (type case) | 201; type normalised; e2e + browser |
| Choosing/editing a plan | no-op / `PUT /plans/undefined` | works; features de-duplicated and validated |
| Admin deactivates a student | silently nothing | account blocked at once, sessions ended; reactivation restores sign-in |
| New student with no marks | "At Risk: High", GPA 0.0 | GPA/attendance "—", risk from real data only; weightage normalised |
| Subject added to a batch later / student moves batch | never reached students | appears on next load; history kept |
| Faculty marks | subject-only check, partial writes | batch-membership check, validate-before-write, bulk upsert |
| Attendance | unvalidated | future dates rejected, re-marking updates instead of duplicating |
| Student preferences | one browser-wide key; theme dead | per student, on the server; theme applies; cleared on sign-out |
| Career planner | fabricated success probability & rank predictions | real match data or "—"; time planner only; AI on request |
| AI features | called automatically on page load | on demand; 30 requests/user/hour; input bounded |

**Universal for any education provider** (new): institution types are School, College, University, Coaching Institute, Training Institute, Skill Development Centre, Vocational Institute, Online Academy, Tutoring Centre, Corporate Training, Other. The wizard also offers every time zone the browser knows, defaulting to the user's own (Asia/Kolkata was missing), a country field with suggestions, and generated academic sessions. The real institution name is shown in the student and faculty apps.

## I. UI Audit

- Screenshots of every page were reviewed at 1440 × 900.
- **Corrected:**
  - prices shown /100 ($0.49 for $49)
  - MB shown as GB
  - raw ISO dates (Users, Institutions, Last Modified)
  - duplicate/undefined React keys
  - status badges for the new "No data" state
- **Made responsive:** several fixed grids (e.g. `grid-cols-4` → `grid-cols-2 lg:grid-cols-4`); `overflow-x-auto` on the wide tables in Security, Users, Assessments and Faculty Reports.
- Mobile widths were **not** systematically crawled (see O).

## J. Missing Feature Audit (added)

- Security Center backed by a real security-event log: failed/denied sign-ins, lockouts, token replay, password changes/resets, forced logouts. It includes monitoring (top addresses, most-targeted accounts), policies read from the running config, and a CSV report.
- Student Class Results (faculty marks, feedback, attendance) and real Fix Plans (list, add practice tasks, mark done).
- Joining-link manager (list + revoke) for admins.
- Change password in the student and faculty apps; header search that navigates.
- Per-student preferences API.

## K. Broken Feature Audit (fixed)

See the issue table: AUD-001, 013, 016–021, 024, 027, 032, 053–056, 059–061, 064, 070, 072, 075 (each with root cause and verification).

## L. Security Findings

**Critical — all resolved and tested:**
- AUD-003: CORS wildcard with credentials
- AUD-005: cross-tenant content
- AUD-013: guessable student passwords
- AUD-057: fabricated Security Center
- AUD-061: dead suspend/reset actions
- AUD-064: deactivation no-op
- AUD-074: platform suspension overridable

**Resolved in code, needs your action:** AUD-004 (`.env` tracked, placeholder secrets — see below).

**High — resolved:**
- AUD-006: mass assignment
- AUD-007: messaging across tenants and spoofed recipient role
- AUD-008: task IDOR and self-awarded points
- AUD-009: error leakage
- AUD-010: duplicate-token 500
- AUD-011: refresh tokens plaintext and never rotated
- AUD-012: sessions not revoked on password change
- AUD-015: cross-role duplicate emails
- AUD-058: CSV formula injection
- AUD-068: joining links couldn't be revoked
- AUD-069: Super Admin activity visible to admins
- AUD-072: shared-computer preference leak

**Medium/low — resolved:**
- AUD-038: no rate limits or trust proxy
- AUD-039: super-admin self-lockout
- AUD-040: ReDoS
- AUD-066: AI cost abuse
- insecure `Math.random` token helper removed (AUD-046)

**Actions only you can do (not code):**
1. Rotate `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (≥ 32 random chars) and change `SUPER_ADMIN_PASSWORD` / `MASTER_ADMIN_PASSWORD`. The server refuses to start in production until you do.
2. `backend/.env` was committed in the past. It is untracked now, but still in git history — treat every secret in it as exposed.
3. Set `CLIENT_ORIGIN`, `APP_URL`, `TRUST_PROXY_HOPS`, SMTP, Cloudinary, and optionally `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` in production.

## M. Performance Findings

**Fixed:**
- planner points polled every 1 s
- faculty assessments N+1 queries → one aggregation
- global benchmark loaded whole collections into memory → aggregation pipelines
- AI calls on every page load (Analytics, Career) → on demand
- notifications re-fetched only every 2 min while the tab is visible
- preference saves debounced (a slider drag = one request)
- institution status cached 30 s in `protect()`
- admin mutations update local state instead of reloading every collection

**Remaining (scales with size, not bugs today):** see O.

## N. Regression Results

After every change: tsc, the relevant e2e group, and, for UI changes, a targeted Playwright check. The final full run is recorded at the top of this report (436/436, 0 tsc errors, build OK, 0 contract gaps, all four apps crawled clean).

Targeted browser checks this round confirmed:
- plan selection and the Change Plan modal (prices, storage, Escape)
- Super Admin user actions
- admin row menus
- student theme saved per student and survives reload
- a second student on the same browser gets their own settings
- theme cleared on logout
- Career page makes 0 AI calls on load and shows no fabricated probability

## O. Remaining Issues (not done — needs a product decision or more time)

1. **Student app content is exam-prep specific:** JEE/NEET career paths, PYQ, ranks, and a career-fit engine based on physics/chemistry/maths. Institution types are now universal, but making the student experience fit a corporate-training or vocational provider needs product decisions on what those learners see.
2. **Grading scale:** GPA is fixed to a 10-point scale with fixed grade bands. Institutions using percentages or letter grades would need a configurable scale.
3. **Admin/Super Admin inbox:** the API supports messaging admins, but no admin or Super Admin UI reads messages.
4. **Plan vs feature switches:** changing an institution's plan does not change its enabled features (Super Admin toggles those separately, as the Plans page states).
5. **Scale:**
   - The Super Admin users list and the admin data feed load full collections with no pagination.
   - Admin GPA/risk is computed in the browser over all marks. Fine for hundreds of students, slow for tens of thousands.
6. **Coverage gaps:**
   - Mobile viewports were not crawled systematically.
   - Frontend unit tests (`frontend/src/admin/tests`) can't run because `vitest` isn't installed.
   - Features that need external services (SMTP email, Cloudinary upload, Anthropic AI) were tested only in their "not configured" paths.

---

## Code-level traceability (major issues this round)

**AUD-064 — Admin Activate/Deactivate did nothing**
- *Location:* `frontend/src/admin/components/pages/StudentManagementTableConnected.tsx` `handleToggleActive` → `PUT /api/admin/students/:id` → `backend/controllers/adminWriteController.js` `updateStudent`.
- *Current (before):* the UI sent `{status:"Inactive"}`; `STUDENT_EDITABLE` only contains `isActive`, so `pick()` dropped it and returned 200. The list read `student.status`, which the API never sent, so every row showed a red dot.
- *Expected:* the account is blocked and shown Inactive.
- *Fix:* `statusToIsActive()` maps status→isActive; both `toId()` serialisers add `status`; confirm dialog before deactivating.
- *Verified:* e2e "Admin: activate / deactivate accounts" (login 403 while inactive, 200 after reactivation; other institute 403).

**AUD-065 — Everyone "At Risk: High"**
- *Location:* `frontend/src/admin/utils/calculations.ts` `calculateSubjectGrade`, `calculateOverallGPA`, `calculateAttendancePercentage`, `calculateRiskLevel`.
- *Why it failed:* no attendance returned 0 → risk High; assessments with weightage 0 (faculty default) counted as nothing; ungraded subjects averaged in as GPA 0; weights not normalised.
- *Fix:* `number | null` for missing data, normalised weights (equal weights when all are 0), risk from existing signals only, averages over students with data. Every consumer was updated (tsc enforced).
- *Verified:* tsc 0, admin crawl clean, screenshots.

**AUD-069 — Super Admin activity visible to admins**
- *Location:* `backend/controllers/adminDataController.js` `getRecentActivity`, `getInstitution`; `backend/utils/auditLogger.js`.
- *Why it failed:* `institutionFilter` returns `{institutionId:null}` for an admin with no institution, which matches every Super Admin entry. The profile returned the raw document, including `modifiedBy`.
- *Fix:* explicit filter excluding super_admin actors; institution-less admin sees only their own actions; profile field whitelist; logger forces platform-level entries.
- *Verified:* e2e visibility group.

**AUD-070 — Add Institution always failed**
- *Location:* `frontend/src/superadmin/components/AddInstitutionWizard.tsx` (sent `"university"`) → `superAdminController.createInstitution` → `models/Institution.js` enum `["School","College","University"]`.
- *Fix:* `utils/institutionTypes.js` (11 types + case-insensitive normaliser, clear 400 listing valid types), the wizard uses the shared list, and a non-string name returns 400 instead of 500.
- *Verified:* e2e "any kind of provider…" checks.

**AUD-074 — Institution could undo a platform suspension**
- *Location:* `superAdminController.setUserStatus` and `adminWriteController.updateStudent`/`updateFaculty` both wrote `isActive`.
- *Fix:* `platformSuspended` flag, `utils/accounts.isAccountBlocked()` used by login, refresh and `protect()`; admin view shows only "Inactive" and gets 409 on activate.
- *Verified:* e2e (8 checks).

**AUD-057 — Fabricated Security Center**
- *Location:* `frontend/src/superadmin/modules/security/services/securityService.ts` (hard-coded `SECURITY_EVENTS`), `SecurityView.tsx` (hard-coded policies).
- *Fix:* `models/SecurityEvent.js`, `utils/securityEvents.js` (fire-and-forget recorder; stores an identifier only if it is a valid email, so a password typed into the email field is never logged), hooks in auth + rate limiters, `controllers/securityController.js`.
- *Verified:* e2e "security events recorded" (+ filters, hostile query), live probe (one lockout = one event).

---

## Final Issue Table

Status "Resolved" means fixed **and** verified by the evidence named. "Resolved (action needed)" means the code is fixed but you must do something outside the code.

| ID | Category | Severity | Issue | Root Cause | Fix | Verification | Status |
|---|---|---|---|---|---|---|---|
| AUD-001 | SA/Institutions | Critical | Creating/re-planning an institution with a plan → 500 | Stored plan display name into lowercase tier enum | Store `plan.tier` | e2e create/change plan | Resolved |
| AUD-002 | SA/Institutions | High | Failed admin creation left orphan institution | No pre-checks / rollback | Pre-check name & email, roll back on failure | e2e "no orphan institution" | Resolved |
| AUD-003 | Security/CORS | Critical | Any `testing-towsoth-*.vercel.app` could call APIs with credentials | Regex origin allow-list | Exact origins from `CLIENT_ORIGIN` | e2e CORS unknown origin → 403 | Resolved |
| AUD-004 | Security/Secrets | Critical | `.env` tracked; placeholder secrets; default passwords | Committed secrets, no guard | Untracked `.env`, `.env.example`, `checkConfig()` blocks production start | Startup warning shown in dev | Resolved (action needed: rotate secrets; purge history) |
| AUD-005 | Security/Tenant | Critical | Cross-institute content read/edit/delete | Content had no `institutionId` | Scoped CRUD + student scope | e2e tenant-isolation group | Resolved |
| AUD-006 | Security/Tenant | High | Mass assignment (e.g. move student to other institute) | `Object.assign(req.body)` | Field whitelists (`pick`) + same-institution checks | e2e 403/ignored-field checks | Resolved |
| AUD-007 | Security/Tenant | High | Message anyone on the platform; spoof recipient role | No role/tenant rules | `CAN_MESSAGE`, same-institution, recipient must exist | e2e messaging group | Resolved |
| AUD-008 | Security/IDOR | High | Student could move task to another student, self-award points | Mass assignment | `taskUpdates` whitelist, server-side points | e2e task checks | Resolved |
| AUD-009 | Security/Leak | High | 5xx echoed raw errors (index names, token) | `sendError(res,500,err.message)` ×149 | `sendServerError` generic mapping | e2e "never leak internals" | Resolved |
| AUD-010 | Auth | High | Concurrent logins → duplicate token 500 | Identical JWTs in same second | `jwtid` UUID + hashed tokens | e2e 3 concurrent logins | Resolved |
| AUD-011 | Auth | High | Refresh tokens plaintext, never rotated | Design gap | SHA-256 storage, rotation, replay revokes all | e2e rotation/replay; live replay probe | Resolved |
| AUD-012 | Auth | High | Password change/reset kept sessions alive | No revocation | Revoke + `sessionsInvalidatedAt` | e2e force-logout/reset checks | Resolved |
| AUD-013 | Security/Credentials | Critical | Student password = roll number | Predictable default | Random temp password + forced change | e2e forced-change flow | Resolved |
| AUD-014 | Admin/Students | High | Short roll number → 500 | Password minlength | Independent temp password | e2e create student | Resolved |
| AUD-015 | Accounts | High | Same email across roles | No cross-role check | `findAccountByEmail` everywhere | e2e duplicate email 409 | Resolved |
| AUD-016 | Notifications | High | notify-faculty stored nothing | Enum missing type | Enum + link to faculty Reports | e2e + notification check | Resolved |
| AUD-017 | Contract | High | Risk-flag/notify/perf-review calls 404 | Wrong paths | Correct endpoints | Contract 0 missing | Resolved |
| AUD-018 | Contract | High | Student tests calls 404; wrong response key | Missing `/student` prefix; `data.results` | Fixed paths/keys | Contract + crawl | Resolved |
| AUD-019 | Admin UI | High | Faculty Rating / Staff Performance crash | Wrong endpoints | Overview endpoints | Crawl clean | Resolved |
| AUD-020 | Admin UI | High | One crash killed the admin app | No page boundary | `PageErrorBoundary` keyed by page | Crawl | Resolved |
| AUD-021 | Admin UI | Critical | Mock data shown when API failed | Fallback import | Removed; real error banner | Code + crawl | Resolved |
| AUD-022 | Admin data | High | Assessments/marks scoped by non-existent field | Wrong filter | `scopedBy` batch/assessment/student | e2e scoping | Resolved |
| AUD-023 | Admin data | High | Institution-less admin got another tenant's profile | `findOne()` fallback | Own minimal profile | e2e | Resolved |
| AUD-024 | Business flow | High | Students couldn't see faculty marks/attendance | Missing feature | `/student/results` + Class Results page | e2e + crawl | Resolved |
| AUD-025 | Notifications | Medium | assessment.created / attendance.low never sent | Not emitted | Emitted on create / low attendance | e2e notifications | Resolved |
| AUD-026 | Leaderboard | Medium | Leaderboard always empty | Collection never written | Live board from results, anonymised | e2e leaderboard | Resolved |
| AUD-027 | Frontend auth | High | Refresh failure loop; token not persisted | Session not cleared | `endSession` hooks, persisted refresh | Browser checks | Resolved |
| AUD-028 | Frontend auth | Medium | Other tab could swap user | No user check on refresh | `getUserId` mismatch ends session | Code review | Resolved |
| AUD-029 | Faculty | Medium | Marks subject-only check, partial writes | Validation order | Batch check, validate-before-write, bulkWrite | e2e grading group | Resolved |
| AUD-030 | Faculty perf | Medium | N+1 queries per assessment | Loop queries | Aggregation | e2e | Resolved |
| AUD-031 | Data integrity | Medium | Deletes orphaned records | No cascade | `cascadeDeleteStudent` + faculty cascade | e2e cascade group | Resolved |
| AUD-032 | Admin UI | High | Student trend = `Math.random()` | Placeholder | Real earlier-vs-later marks | Code | Resolved |
| AUD-033 | SA UI | Medium | Institution column "—" | Name not resolved | Institution name map | e2e users check | Resolved |
| AUD-034 | SA UI | Medium | Fake "PRODUCTION / All systems operational" | Hard-coded | Real env + `/system/status` | Crawl | Resolved |
| AUD-035 | Email | Medium | Dev email log truncated | 200-char slice | Full dev log; prod fails loudly without SMTP | Server log | Resolved |
| AUD-036 | Email | Low | Links to dead localhost:3001 | Hard-coded URL | `appUrl()` from `APP_URL` | Code | Resolved |
| AUD-037 | Errors | Medium | Malformed id → 500 | CastError unhandled | 400 mapping | e2e malformed-id checks | Resolved |
| AUD-038 | Security | Medium | Few rate limits; no trust proxy | Missing config | Failure-based limiters, trust proxy | e2e + live lockout probe | Resolved |
| AUD-039 | Security | Medium | Super Admin could lock out the platform | No guard | `guardSuperAdminLockout` | e2e 409 checks | Resolved |
| AUD-040 | Security | Low | ReDoS via user regex | Raw `$regex` | `escapeRegex` | e2e regex-safe check | Resolved |
| AUD-041 | Admin perf | Medium | Every mutation reloaded 21 collections | Full refetch | Local state updates | Code | Resolved |
| AUD-042 | Code quality | Medium | 88 TypeScript errors | Accumulated | Fixed (0) | tsc | Resolved |
| AUD-043 | SA UI | Low | React key warning in Plans | Plans lacked `id` (see AUD-060) | `shapePlan` adds `id` | Crawl clean | Resolved |
| AUD-044 | SA UI | Low | Raw ISO dates | No formatting | `formatDateTime/formatDateOnly` | Screenshots | Resolved |
| AUD-045 | Student | Low | Calls to non-existent `/ai/learning-coach` | Dead page | Removed dead page/modules | Contract + crawl | Resolved |
| AUD-046 | Security/Dead code | Low | `Math.random` token generator in client | Leftover mock | Removed (tokens are server-only) | tsc; grep | Resolved |
| AUD-047 | Timetable | Medium | Entries not validated to institution | Missing checks | Slot/assignment/clash validation | e2e timetable | Resolved |
| AUD-048 | Perf | Medium | Global benchmark loaded whole collections | In-memory joins | Aggregation pipelines | e2e | Resolved |
| AUD-049 | Student UI | Low | Invalid SVG path with empty chart data | Empty data | Real data + empty states | Crawl: no console errors | Resolved |
| AUD-050 | Backend deps | Low | `ms` undeclared | Missing dependency | Added to package.json | npm ls | Resolved |
| AUD-051 | Auth | Medium | Institution suspension only at refresh | No per-request check | Cached status in `protect()` | e2e suspended institute blocked at once | Resolved |
| AUD-052 | Student UI | High | Leaderboard/Global/Goals/Analytics fabricated | Mock data | Real endpoints | e2e + crawl | Resolved |
| AUD-053 | Student UI | High | Messages crash, results broken, 1 s polling | Type errors / bad imports | Fixed | tsc + crawl | Resolved |
| AUD-054 | Student UI | High | Fix Plans hard-coded with dead buttons | Mock array | `/tests/fix-plans` + real actions | e2e + crawl (POST 201) | Resolved |
| AUD-055 | Student flow | High | No Class Results; notification links dead | Missing page/mapping | Class Results + link mapping | e2e + crawl | Resolved |
| AUD-056 | Student UI | Medium | Header search dead; no change password | `console.log` stub | Page search + Change password | Crawl | Resolved |
| AUD-057 | SA/Security | Critical | Security Center fabricated | Hard-coded arrays | Real event log, monitoring, policies, CSV | e2e + live probe | Resolved |
| AUD-058 | Security | High | CSV formula injection in 7 exports | Unescaped cells | Shared `toCsv` guard | Unit check of guard + downloads in crawl | Resolved |
| AUD-059 | Admin/Assessments | High | Page entirely mock; fake create | Mock service | Real overview; fake modal removed | tsc + crawl | Resolved |
| AUD-060 | SA/Plans | High | Plan select/edit broken | API returned only `_id` | `shapePlan` returns `id` | e2e + browser check | Resolved |
| AUD-061 | SA/Users | Critical | Suspend/reset/force-logout buttons dead | No handlers wired | Wired actions + confirms, export, filters | Crawl + e2e API | Resolved |
| AUD-062 | SA/Plans | Medium | Price /100, MB shown as GB | Wrong formatting | Correct price, `formatStorageMb` | Screenshot | Resolved |
| AUD-063 | UX/A11y | High | Popups not closable with Escape | Missing handlers | `useEscapeKey` everywhere | Crawl (82 admin buttons, no blocking) | Resolved |
| AUD-064 | Admin/Students | Critical | Activate/Deactivate no-op | status vs isActive | Mapping both ways | e2e (10 checks) | Resolved |
| AUD-065 | Admin/Logic | High | Missing data = failing grades | 0 for no data; weights | Nullable metrics, normalised weights | tsc + crawl | Resolved |
| AUD-066 | Admin/AI | Medium | Auto AI calls; crash on nulls; no AI limit | Effect on mount | On demand, validation, 30/h limiter | Crawl (no 503 on load) | Resolved |
| AUD-067 | Admin | Medium | Academic session hard-coded | Literal string | Institution value / current year | tsc + crawl | Resolved |
| AUD-068 | Admin/Security | High | Joining links couldn't be listed/revoked | No UI | Joining Links dialog | e2e list/revoke + tsc | Resolved |
| AUD-069 | Visibility | High | Admin could see Super Admin actions | Null filter; raw profile | Actor filter, whitelist, logger | e2e visibility group | Resolved |
| AUD-070 | SA/Institutions | Critical | Wizard creation always 400; not universal | Case mismatch; 3 types | 11 types, normaliser | e2e + tsc | Resolved |
| AUD-071 | SA/Institutions | Medium | No Asia/Kolkata; fixed countries/sessions | Static lists | Browser time zones, free country, generated sessions | tsc | Resolved |
| AUD-072 | Student/Privacy | High | Preferences shared across users on a computer | One localStorage key | Server-side per student | e2e + browser check | Resolved |
| AUD-073 | Student/Career | High | Fabricated success probability & ranks | Invented formulas | Removed; real data or "—"; AI on request | Browser check (0 AI calls, no probability) | Resolved |
| AUD-074 | Governance | Critical | Admin could undo platform suspension | Shared `isActive` | `platformSuspended` + `isAccountBlocked` | e2e (8 checks) | Resolved |
| AUD-075 | Student/Subjects | Medium | New/moved-batch subjects never reached students | Seed-once logic | Additive sync each load | e2e | Resolved |
| AUD-076 | Console | Low | Router warnings, favicon 404, refresh probe noise | Defaults | Future flags, favicon, signed-in hint | Crawl: 0 console messages | Resolved |
