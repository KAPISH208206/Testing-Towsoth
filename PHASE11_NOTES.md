# Phase 11 — Cross-Panel Linking Audit: Critical Multi-Tenancy Fix

Triggered by the explicit instruction to verify SuperAdmin/Admin/Faculty/
Student are *properly linked*, not just individually working. That's a
different lens from every prior phase (which each audited one panel in
isolation) — this one asked "does data actually flow correctly and stay
correctly bounded *across* roles and institutions." It surfaced the most
severe issue found in this entire project so far.

## The core finding: zero institution isolation, platform-wide

SuperAdmin has a full, real "Institutions" management system (confirmed
real back in Phase 9) — the entire premise of a multi-tenant platform
where multiple schools/colleges share one deployment. But:

**Every single Admin data-read endpoint did `Model.find()` with no
institution filter at all.** Any Admin, from any institution, saw every
other institution's students, faculty, streams, batches, subjects,
attendance, joining-link invites — everything. Confirmed the model layer
made this worse: only `Student` and `Faculty` even *had* an
`institutionId` field. `Stream`, `Batch`, `AdminSubject`, `Staff`, and
`SubjectAssignment` had no institution concept at all, anywhere in the
schema — meaning even a scoped read wasn't possible until the schema
itself was fixed.

Traced the chain to confirm this was a real, live exposure and not a
theoretical one: `SuperAdmin.createInstitution` correctly sets a new
Admin's `institutionId` to the real Institution's Mongo `_id` — so the
multi-tenant *intent* was there and partially wired, just not enforced
anywhere on the read or write side.

## What changed

**Schema — added `institutionId` where it was missing**
`Stream`, `Batch`, `AdminSubject`, `Staff`, `SubjectAssignment`. (Assessment/
AssessmentMark/Research*/Evaluation*/Timetable* models were checked too —
confirmed via grep that nothing anywhere in the codebase ever creates
these yet, so they're always empty in practice. Left unscoped with an
explicit code comment rather than guessing at a scoping strategy for
data that doesn't exist yet — flagged for whenever those features get
built.)

**New shared utility — `utils/institutionScope.js`**
Three helpers (`withInstitution`, `sameInstitution`, `institutionFilter`),
used consistently everywhere instead of each controller reimplementing
its own copy (which would risk drifting apart over time).

**Every admin write endpoint, closed two ways:**
- *Create* now stamps `institutionId` from the requester (Stream, Batch,
  Subject, Staff, SubjectAssignment — previously none of them did this).
- *Update/delete* now verify the target record already belongs to the
  requester's institution before allowing the operation — this closes an
  IDOR-style hole: even once reads were scoped, an admin who *knew or
  guessed* another institution's record id could still modify or delete
  it directly by id, despite never being able to see it in any listing.
- *Cross-reference creation* also checks both sides belong to the same
  institution — e.g. creating a Batch under a Stream now verifies that
  Stream is actually yours; creating a Subject-Assignment verifies the
  subject, faculty, *and* batch all belong to you; creating a Faculty
  member with subjects/batches pre-selected only auto-creates assignments
  for ones that pass this check.

**Every admin read endpoint (`adminDataController.js`), fixed at the
root:** the generic `getAll` helper now applies `institutionFilter`
automatically — one change closes it for Streams, Batches, Subjects,
Students, Faculty, Staff, and SubjectAssignments simultaneously.
`AttendanceRecord` has no institutionId of its own (keyed by batchId), so
it's scoped by first resolving the institution's own batch ids, then
filtering attendance to those. `getInstitution` (singular) was also
broken in the same spirit — it did `Institution.findOne()`, always
returning whichever institution happened to be first in the whole
collection regardless of who asked. Now resolves the requester's *own*
institution by id.

**Two more instances of the identical read-leak pattern, found by
grepping the whole backend for unfiltered `.find()`/`.find({})` calls
outside the files already fixed:**
- `listJoiningLinks` — any admin could see every institution's pending
  student invites (names, emails, roll numbers).
- `revokeJoiningLink` / `sendJoiningLinkEmailAction` — no ownership check
  at all; an admin who knew a link's id could revoke or trigger an email
  send for another institution's invite.

(Every other unfiltered `.find()` in the backend was checked individually
and confirmed *correctly* platform-wide by design — SuperAdmin's own
dashboard/audit-log/plans/platform-users views are supposed to see
everything, that's the role's actual job.)

## The second critical finding: institution suspension was purely cosmetic

While tracing what SuperAdmin's controls actually *do* downstream (the
other half of "proper linking" — not just data isolation, but SuperAdmin
actions actually taking effect): `setInstitutionStatus` correctly writes
`"suspended"` to the database. **Nothing, anywhere, ever read that field
back.** The login flow checked whether the individual *user* account was
active, but never checked whether that user's *institution* was
suspended. A suspended institution's Admin, Faculty, and Students could
all keep logging in and using the system completely normally — the
Suspend button updated a value nobody consulted.

Fixed at both the enforcement points that matter:
- **Login** — now checks institution status right after password
  validation, before issuing any tokens.
- **Token refresh** — also checks it (previously only decoded the JWT
  payload, never re-fetched the user or their institution). Access tokens
  are 15 minutes; this means a suspension takes effect for an *already
  logged-in* session within one token lifetime, not just for fresh
  logins. Confirmed this integrates correctly with the existing frontend
  with zero frontend changes needed — `apiClient.ts`'s refresh-failure
  handler already treats any non-2xx response from `/auth/refresh` as
  "log the user out," not specifically 401, so the new 403 response is
  already handled correctly.
- **New self-enrollment via joining link** — same gap, same fix: a
  suspended institution's joining links now correctly stop working for
  new signups, not just existing accounts.

## Verified
- `node --check` clean on every backend `.js` file in the repo.
- Traced the real `institutionId`-assignment chain
  (`SuperAdmin.createInstitution` → `Admin.institutionId`) to confirm the
  fix takes effect against real data, not just in theory.
- Grepped the entire backend for every unfiltered `.find()`/`.find({})`
  call and individually classified each one as "needs scoping" (fixed) or
  "correctly platform-wide by design" (left alone) — not a blanket
  find-and-replace.
- Confirmed the frontend's existing refresh-failure handling
  (`res.ok` check, not a 401-specific check) already handles the new 403
  institution-suspended response correctly with no frontend changes.

## Found, not fixed this phase (noted for a future pass)
- Plan limits (seat counts, feature caps tied to a subscription plan) are
  stored on `Institution`/`Plan` but not enforced anywhere — e.g. nothing
  stops an institution on a plan with a student-count cap from exceeding
  it. Real feature, needs its own scoping (what should happen at the
  limit — block, warn, auto-upgrade-prompt?) before implementation makes
  sense, same reasoning as the SuperAdmin billing/compliance sections
  flagged in Phase 9.
- The same institution-suspension check could reasonably extend to
  faculty-side and student-side authenticated actions beyond just
  login/refresh (e.g. blocking new content creation mid-session) — the
  15-minute token-refresh window already closes the practical gap for
  read access; write actions during that window are a smaller residual
  surface, flagged rather than chased further this phase.
