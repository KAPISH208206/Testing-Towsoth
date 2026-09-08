# Phase 30 — StudentDashboard Fixed + Critical False-Success Bug Found and Fixed in Import Wizard

Two fixes this phase: the last of the "confirmed fake" pages from
Phase 27's checklist (StudentDashboard), and a newly-discovered bug in
the bulk data import wizard that's more severe than most findings in
this audit — not missing data, but an active false claim of success.

## Fix #1: StudentDashboard.tsx — was fully fake, now real

Same "own comment admits it" pattern as several other pages this
audit — hardcoded "1,248 students," fabricated trend deltas. Rebuilt
using the same real computations already proven across Phase 24/26
(getStudentGPA, getStudentAttendance, getStudentRiskLevel): real
summary stats, real batch performance table (now including a real
per-batch at-risk count), and real Assessment Completion / Pass
Rate metrics using the same honest "-" empty state as Analytics.tsx when
no assessments exist yet rather than a misleading 0%. "Engagement Score"
and "Academic Insights Generated" were removed, not faked differently —
neither has any real backing anywhere in this system. "Recent Alerts"
uses the same real institution-scoped audit feed as everywhere else
(Phase 14), filtered to non-success entries so it reflects genuine
alerts rather than routine activity.

## Fix #2: DataImportWizard — a false-success bug, not just fake data

While checking the last unassessed item from Phase 27's list
(ImportDataPage.tsx), found something more serious than the typical
"page shows fabricated numbers" pattern that's been the theme of this
whole audit. The import wizard's CSV parsing, column-mapping, and
validation logic are all genuinely real (FileReader, real per-row
column mapping). But executeImport — the actual "do the import" step —
was five setTimeout calls animating a progress bar, with zero API
calls anywhere, followed by an unconditional "Import Successful!"
screen. An admin uploading a real CSV of students would see a complete,
convincing success confirmation while nothing was ever saved to the
database. This is a different and worse category of bug than a fake
dashboard number: it's an affirmative false claim about an action having
been taken, discoverable only later when the "imported" people don't
exist anywhere.

Fixed by wiring real per-row creation for three of the four import
types:
- Students: resolves the CSV's stream/batch name strings to real
  Stream/Batch IDs by matching against real data (case-insensitive),
  then calls the already-real createStudent per row. A batch or stream
  name that doesn't match anything real fails that specific row with a
  clear reason, rather than silently skipping or crashing the whole
  import.
- Faculty and Staff: same pattern, calling the already-real
  createFaculty/createStaff.
- Academic (bundled stream+batch creation) is explicitly not
  claimed as supported — selecting it now shows an honest message that
  this file was skipped, rather than a fake success count. Bulk-creating
  new streams/batches together needs real dedup logic against existing
  data that's a genuinely separate, larger piece of work, not something
  to rush into this pass.

Also surfaced, noted, but correctly left out of scope: the real backend
createStaff endpoint doesn't accept a role field at all, even though
the Staff model has one — a CSV "role" column is silently not applied
now, which is honest about what the endpoint actually does, but the gap
itself belongs to a future fix on that endpoint, not this wizard.

The completion screen was rebuilt to match: it now shows real per-type
save counts (e.g., "8/10 Students Saved") and, when any row failed, a
real list of which rows failed and why — replacing the blanket "Your
data has been imported and is now available across all modules" claim
that was true 0% of the time.

## Verified
- node --check clean on every backend .js file (unaffected this
  phase — every fix calls already-real, already-verified endpoints;
  no backend changes were needed).
- Brace/paren balance check on both touched frontend files.
- Confirmed every icon used in the rewritten StudentDashboard.tsx is
  actually referenced (checked total mentions, not a single narrow
  pattern, after Phase 28's near-miss on this exact check).
- Confirmed the real createStaff endpoint's actual accepted fields
  by reading the backend controller directly rather than assuming the
  frontend's typed signature was the complete picture — this is what
  surfaced the role-field gap.
- Confirmed the rewritten completion screen's "Done" button explicitly
  calls both onSuccess and onClose — the previous code auto-closed
  the modal 2 seconds after a fake success, which would have hidden a
  real per-row failure list from the admin before they could read it.

## Remaining from the Phase 27 checklist
- TimetableManagement.tsx — needs a real schedule-creation flow design.
- TowsothGlobal.tsx — needs a privacy-safe cross-institution design.
