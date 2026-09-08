# Phase 2 — Student Joining Link (done)

Closes the audit's "Student Joining Link" item. This was a bigger gap than
the audit description suggested: a complete, polished 637-line public
enrollment page (`StudentJoiningPage.tsx`) already existed in the codebase
but was never routed anywhere and ran entirely on mock data — nobody could
ever have reached it. Per your instruction to fix real-but-fake features
even when the audit doesn't mention them by name, that page is now fully
wired end to end, not just the admin-side link generator.

## What changed

**Backend**
- `models/JoiningLink.js` — new. One doc per invited student. Stores only
  a SHA-256 hash of the token (never the raw token), single-use, revocable,
  expiring.
- `models/Student.js` — extended with optional self-enrollment profile
  fields (dateOfBirth, gender, address/city/state/pincode, guardian info,
  previousQualification). Additive only, nothing existing changed.
- `controllers/joiningLinkController.js` — new.
  - Admin: `createJoiningLink` (also powers "Regenerate" — same call
    invalidates any live link for that student and issues a fresh token),
    `listJoiningLinks`, `revokeJoiningLink`, `sendJoiningLinkEmailAction`.
  - Public: `validateJoiningLinkPublic` (GET), `submitJoining` (POST) —
    creates the real Student record, auto-logs them in (same token/cookie
    flow as normal login), returns the session payload the frontend needs.
- `validators/joiningLinkValidator.js` — new, express-validator rules for
  both admin creation and the public submit form.
- `utils/emailService.js` — added `sendJoiningLinkEmail`.
- `routes/adminWriteRoutes.js` — 4 new routes under `/api/admin/joining-links`.
- `routes/publicRoutes.js` — new, mounted at `/api/public` (unauthenticated,
  rate-limited 20 req/15min/IP). `server.js` registers it.

**Security specifics**
- Raw token only ever exists in the URL — DB stores a hash, same pattern as
  a password-reset link.
- Public endpoints return 404/410, never 401 — the frontend's shared API
  client auto-triggers a cookie refresh on 401, which must never fire for
  an anonymous visitor.
- The public submit endpoint trusts the request body for `password` and
  optional profile fields ONLY — name/rollNo/stream/batch/institution/role
  always come from the server-side JoiningLink doc, so a student can't
  self-assign to a different batch/institution or elevate role.
- Duplicate-seat checks (rollNo+batch, email) run both at link-creation and
  again at submit time, closing the race where the seat fills in between.
- send-email endpoint re-verifies the token hash server-side before
  sending anything, so a stale/tampered token can't trigger a send.

**Frontend**
- `admin/services/joiningLinkService.ts`, `admin/services/joinService.ts` —
  new. Real API calls (admin-authenticated and public respectively).
- `AddStudentWithJoiningLink.tsx` — no longer generates a fake local token;
  calls the real backend, with loading state and error handling. Also
  fixed misleading copy that claimed "Student Added Successfully" at the
  link-generation step — no Student record exists until the student
  actually completes the form, so it now says so.
- `JoiningLinkDisplay.tsx` — `onRegenerate`/`onSendEmail` are now properly
  awaited; a failed regenerate/send shows a real error instead of always
  claiming success (this was a genuine bug — the old code fired the
  success toast immediately, before the action even ran).
- `StudentJoiningPage.tsx` — rewritten to call the real validate/submit
  endpoints instead of mock timeouts + hardcoded "John Doe" data. Dropped
  its dependency on `InstitutionBrandingEngine` (an admin-only context —
  calling that hook here would have crashed the page for every visitor,
  since the page is public and unauthenticated). On successful enrollment
  it auto-logs the student in rather than linking to a `/login` route that
  didn't exist.
- `App.tsx` — `/join/:token` is now a real public route, checked before the
  login gate (this app doesn't route the logged-out view through
  react-router at all, so it's a direct pathname check). Works whether or
  not someone is already logged in on that browser.

## Bugs caught and fixed before they shipped (not after)
- `expiresAt`/`createdAt` arrive from the API as JSON strings but
  `JoiningLinkData` types them as `Date` and calls `.getTime()` directly —
  would have thrown at runtime. Fixed by converting in the service layer.
- `useInstitutionBranding()` throws outside its provider, which only
  exists inside the logged-in admin app — would have crashed the public
  join page for every visitor. Removed the dependency.
- `JoiningLinkDisplay`'s regenerate/send-email handlers showed a success
  toast unconditionally, before the (now-async, real) action even
  resolved. Fixed to await and only report success on actual success.

## Verified
- `node --check` clean on every backend `.js` file in the repo (not just
  the new ones).
- Brace/paren balance check on every touched frontend file.
- Full manual trace of every new response shape against exactly what its
  frontend consumer reads.
- Same sandbox limitation as Phase 1: no network here, so `npm install` /
  `npx tsc --noEmit` / `npx vite build` / a live Express boot test could
  not be run. Please run those once you pull this in.

## Still open (out of scope for this phase, noted for later)
- No admin UI to browse/revoke the `GET /api/admin/joining-links` list yet
  — endpoint exists, page doesn't. Natural fit for the Admin panel phase.
- `AddStudentModal.tsx` (the older, simpler "add student directly" modal)
  is untouched — separate flow, not part of this feature.
