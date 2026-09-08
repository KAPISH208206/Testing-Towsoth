# Phase 31 — TimetableManagement: Fully Real, Including Missing Creation Flow

Fourth of the "structural gap" fixes this audit (Assessment in Phase 23,
StaffPerformance in Phase 28, FacultyRating in Phase 29). One item left
after this: TowsothGlobal, which needs a privacy-safe cross-institution
design rather than a straightforward wiring fix.

## The gap, confirmed precisely

useTimetableManagementData.ts was already excellent, genuinely real
code — the grid, faculty workload calculation, subject distribution, and
utilization metrics were all correctly computed from real useData()
functions. But two things made the whole feature structurally unusable:

1. TimetableEntry.create() was never called anywhere in the backend —
   same class of gap as Assessment/StaffPerformance/FacultyRating before
   their respective fixes.
2. Neither TimeSlot nor TimetableEntry had an institutionId field, even
   though the real GET endpoints (getTimeSlots/getTimetableEntries) both
   route through the shared getAll() helper, which filters by
   institutionId via institutionFilter(). Since neither model ever had
   that field, a real admin's query would never match any document that
   somehow did exist — the read path itself was silently broken by the
   same missing field for every institution, not just empty for lack of
   data.

Also found in passing while touching this page: an "Export Schedule"
button that only ran alert('Timetable export feature - Coming soon!')
with a console.log — a leftover placeholder despite having a real
onClick, so it didn't surface in the "missing onClick" sweep this audit
has otherwise relied on. Fixed alongside the main issue since it was
directly adjacent.

## What changed

Backend:
- TimetableModels.js — institutionId added to both TimeSlot and
  TimetableEntry schemas.
- POST /api/admin/time-slots — the missing period-definition endpoint.
  An institution needs at least one real period before any class can be
  scheduled against it.
- POST /api/admin/timetable-entries — the missing entry-creation
  endpoint. Verifies a real SubjectAssignment actually links this
  faculty, subject, and batch (same "is this real" check used throughout
  this project) before allowing the class to be scheduled, and rejects a
  double-booking (same batch, same day, same slot already has an entry)
  rather than silently overwriting it.
- DELETE /api/admin/timetable-entries/:id — for correcting mistakes,
  institution-scoped and ownership-checked like every other delete
  since Phase 11.

Frontend:
- DataContext.tsx — createTimeSlot, createTimetableEntry,
  deleteTimetableEntry added, following the same real
  request-then-local-state-update pattern as every other create/delete
  action in this file.
- TimetableManagement.tsx:
  - A real "Set Up Class Periods" prompt appears when no time slots
    exist yet, with a real inline form — the grid literally cannot be
    used until at least one period exists, so this isn't optional
    polish.
  - Empty grid cells are now real buttons that open a real "Schedule a
    Class" form, populated only with the batch's actual real
    SubjectAssignment combinations (a teacher can't be scheduled to
    teach a subject they're not actually assigned to teach this batch —
    enforced both in this dropdown and again server-side).
  - Filled cells get a real remove button (appears on hover), calling
    the real delete endpoint with a confirmation prompt.
  - "Export Schedule" now does a real CSV export of the selected batch's
    actual scheduled classes, replacing the placeholder alert.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on both touched frontend files.
- Confirmed every icon added to TimetableManagement.tsx's imports
  (Plus, X) is actually used, checked alongside the pre-existing icons
  to confirm none were orphaned by the rewrite.
- Caught and fixed a real endpoint-path mistake before it shipped: the
  new create/delete functions were first written calling
  adminApi.post('/data/time-slots', ...), which would have hit
  /api/admin/data/time-slots — but these routes were added to
  adminWriteRoutes.js, which mounts at /api/admin directly (matching
  createStaff's '/staff' pattern, not adminDataRoutes' '/data/...'
  pattern). Fixed to the correct '/time-slots' / '/timetable-entries'
  paths before considering this done, rather than discovering the
  mismatch after delivery.
- This phase's two multi-function backend insertions into
  adminWriteController.js both used the larger-anchor approach adopted
  after Phase 24/28's swallowed-signature mistakes and passed
  node --check clean on the first attempt.

## Where this leaves the structural-gap thread
Assessment (Phase 23), StaffPerformance (Phase 28), FacultyRating
(Phase 29), and now TimetableManagement have all had the same underlying
class of bug fixed: real, well-built display logic that could never show
real data because nothing could create it. TowsothGlobal is the one
remaining item from Phase 27's checklist, and it's a genuinely different
kind of problem — not a missing creation flow, but a page whose entire
premise (cross-institution comparison) runs into Phase 11's intentional
institution-scoping boundary.
