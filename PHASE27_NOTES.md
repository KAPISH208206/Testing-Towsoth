# Phase 27 — Admin Panel Audit, Continued: StaffDashboard Fixed + 6 More Pages Found Fake

Widened the audit past "missing onClick" (which several fully-fake pages
passed cleanly, same lesson as Phase 24/25 — a page can be entirely fake
with zero stub-pattern tells) to directly checking real-data usage across
every remaining unverified Admin page. Found six more pages that are
substantially or entirely fake. Fixed one (StaffDashboard) fully this
phase; the other five are checkpointed below with enough detail to pick
up individually, same discipline as every prior checkpoint in this audit.

## Fixed: StaffDashboard.tsx — was fully fake, now real

useStaffDashboardData.ts sourced everything from a local
services/management/staffService.ts file returning fixed constants —
"Total Staff: 247," "Task Completion Rate: 94.2%," and (same severity
pattern as every other fake-AI finding this audit) an "AI Operational
Insights: 156" metric with literally nothing behind it.

Rewired to real data: Total Staff, Active Staff, On Leave, and
Departments Covered are now real counts from useData().staff. The
"Operations & Engagement Metrics" section (attendance rate, task
completion, response time, the fake AI-insights count) was removed,
not faked differently — none of it is tracked anywhere in this system for
staff (no staff task or attendance tracking exists, unlike students').
The department table now shows real staff-per-department counts, with
the fabricated completion/attendance columns dropped for the same
reason. "Recent Activities" now uses the real institution-scoped
recentActivity feed Phase 14 already built for the main Dashboard —
genuinely more useful than the five hardcoded fake activity strings it
replaced, and ties this page into the same real audit infrastructure
everything else in the admin panel now shares.

## Found this phase, not yet fixed (checkpoint)

- StaffPerformance.tsx (248-line hook, useStaffPerformanceData.ts)
  — entirely fake staff performance reviews (fabricated scores like
  disciplinePunctuality: 4.9, supervisorFeedback). Maps to the real
  StaffPerformance model, which — like Assessment before Phase 23 —
  has zero creation points anywhere in the backend. Same structural
  gap: the collection this page reads from can never have real data
  until something can create a review. Needs a real "who conducts a
  staff review" design decision (most natural: Admin rates staff,
  mirroring how Faculty grades students) before building.
- FacultyRating.tsx (596 lines) — same pattern, maps to the real
  FacultyRating model, also confirmed dormant (no creation flow) back
  in Phase 11. Larger page than StaffPerformance; same underlying gap.
- TimetableManagement.tsx — the one exception that's genuinely
  wired correctly (useData(), real Stream/Batch filtering) but
  will always show an empty timetable: confirmed via fresh grep that
  TimetableEntry/TimeSlot have zero creation points anywhere in
  the backend, same class of gap as Assessment was. Needs a real
  schedule-creation flow (who builds a timetable — Admin, per batch?)
  before this page can ever show anything.
- TowsothGlobal.tsx — a "READ-ONLY" cross-institution ranking/
  benchmark page. Different complexity from the others: Phase 11's
  institution-scoping intentionally prevents one Admin from seeing
  another institution's data, so a real version of this page needs a new
  privacy-safe design (e.g., a SuperAdmin-computed anonymized ranking
  exposed to Admins) rather than a simple wiring fix — closer in shape to
  the student-side Peer Insights gap (Phase 20) than to a normal fake-
  data page.
- StudentDashboard.tsx — fully fake ("// Mock data - would come
  from API/database", its own comment), same "1,248 students" style
  fabricated stats as everything else in this category. Registered at a
  different route ('student-dashboard') than the real main Dashboard
  ('dashboard', fixed since early phases) — likely a drill-down/detail
  view, not yet checked for what it should actually show.
- ImportDataPage.tsx — not yet fully assessed; uses a
  DataImportWizard component and local AdminModeEngine UI state
  rather than useData()/adminApi directly. Whether the actual CSV-
  import processing is real needs checking inside that wizard component
  specifically, not just this page file.

## Verified
- node --check clean on every backend .js file (unaffected this
  round — pure frontend fix against already-real useData() fields).
- Brace/paren balance check on both touched files.
- Confirmed RecentActivityItem's real fields (id, user, action,
  timestamp) match what Phase 14 actually defined, rather than
  assuming a shape.
- Confirmed via fresh grep (not relying on Phase 11's older finding)
  that TimetableEntry.create/TimeSlot.create still don't exist
  anywhere in the current backend before concluding that page's real
  wiring doesn't actually help it show data.
