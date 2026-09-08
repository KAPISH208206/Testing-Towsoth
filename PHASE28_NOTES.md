# Phase 28 — StaffPerformance: Fully Real, Including the Missing Creation Flow

First of the two "same structural gap as Assessment" pages flagged at
the end of Phase 27. FacultyRating (larger, and needs a Student-facing
submission UI that doesn't exist anywhere yet) is next.

## The gap, confirmed precisely

Checked the real StaffPerformance model schema before designing
anything: staffId, evaluatorId, period, productivity,
punctuality, teamwork, initiative, overallScore. The frontend's
fake data (useStaffPerformanceData.ts's hardcoded allStaff array) had
invented six different dimensions (workEfficiency, taskCompletionQuality,
disciplinePunctuality, communication, responsiveness,
attendanceConsistency) that don't correspond to what the real schema
actually tracks. Rather than force-mapping a fake 6-dimension UI onto a
real 4-dimension schema, rebuilt the UI to honestly show what's really
tracked — same principle as every other real/fake reconciliation in this
project.

Confirmed via fresh grep — same check as Phase 27 — that
StaffPerformance.create() was never called anywhere in the backend.
Same structural class of bug as Assessment before Phase 23: the
read/display logic could be perfectly correct and the page would still
always be empty, because nothing could create the underlying data.

## What changed

Backend:
- EvaluationModels.js — added institutionId to both FacultyRating
  and StaffPerformance schemas (fixing this for both now, even though
  only StaffPerformance's creation flow is built this phase — no reason
  to leave FacultyRating's scoping gap for a separate pass when it's the
  same one-line fix).
- GET /api/admin/data/staff-performance — real overview: every real
  staff member, with their most recent review's scores (or null if
  never reviewed) — a live dashboard should reflect current standing,
  not a blended lifetime average.
- POST /api/admin/data/staff/:id/performance-reviews — the missing
  creation endpoint. Validates all four dimensions are numbers 1-5,
  computes overallScore as their average, institution-scoped and
  audit-logged like every other admin write since Phase 11.

Frontend:
- useStaffPerformanceData.ts — fully rewired to fetch real data and
  expose a real submitReview action. Departments filter now derives
  from real distinct department values instead of a fixed 8-item guessed
  list (same fix pattern as Phase 25's StaffManagement). The "minimum
  score" filter deliberately always shows staff with no review yet
  rather than hiding them — a missing review should be visible as
  something to address, not filtered away.
- StaffPerformance.tsx — full rewrite around the real 4 dimensions.
  Added a real review-submission modal (didn't exist in any form before)
  with 1-5 sliders per dimension and a period field. Cards for
  never-reviewed staff say so honestly instead of showing fabricated
  numbers, and get a "Record Review" button instead of "Add New Review."

## A mistake caught immediately (same class as Phase 24's)

Adding the two new controller functions to adminWriteController.js
before updateStaff swallowed that function's signature the same way a
str_replace edit did in Phase 24 — caught by the same routine
node --check pass immediately after the edit, before moving on. Noting
the recurrence plainly: this is now the second time this exact mistake
pattern has happened in this project, both times caught before delivery
by never skipping verification, but worth being honest that it's a real,
repeatable failure mode of this kind of edit rather than a one-off.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on both touched frontend files.
- Confirmed every icon imported in the rewritten StaffPerformance.tsx
  is actually used (the Star icon's usage was on its own line and
  needed a second grep pass to confirm — didn't conclude "unused" from
  a single pattern miss).
- Confirmed the real schema's field names and value range (1-5) before
  writing the frontend, rather than assuming the fake UI's shape was
  close enough to reuse.
- Re-ran the full backend syntax sweep (not just the one touched file)
  after fixing the swallowed-signature mistake, to catch any other
  edits made in the same pass that might have had a similar issue.

## Still to do
FacultyRating.tsx (596 lines) — same structural gap, but larger in
scope: the real model requires a student to submit the rating
(studentId field), and no UI exists anywhere in the Student app to do
that yet. This one needs a new Student-facing feature built alongside
the Admin-facing real aggregate view, not just an Admin-side fix.
