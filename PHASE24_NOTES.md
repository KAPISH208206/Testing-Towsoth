# Phase 24 — Admin Panel Audit (In Progress): Two Major Fixes

Continuing the same rigorous per-button audit methodology from Phase 23
(Faculty), applied to Admin — 23 registered pages, much larger surface
than Faculty's 7. Swept every page for buttons missing onClick (the
proven dead-button signal). Two pages had real, serious problems; five
more flagged with dead buttons still need individual investigation
(listed at the end — this phase is a checkpoint, not the full audit).

## Fix #1: SystemControl.tsx — removed actively misleading security claims

This was worse than a missing feature — it was false claims about
security and compliance posture. The page displayed, as if real:
"Data Encryption: Active — AES-256 encryption for all sensitive data,"
"Backup Schedule: Active — Daily at 02:00 AM, retention: 30 days," and
four "Connected"/"Active" external integrations (Google Workspace,
Microsoft Azure AD, Zoom, a Payment Gateway) with fabricated sync
timestamps. None of it is real — no encryption-config tracking, no
backup system, and no SSO/payment integration exists anywhere in this
codebase. An admin reading this page could reasonably have believed real
protections were in place that aren't. This is a different severity
class from "this button doesn't do anything" — it's actively
misinforming the person responsible for the institution's data safety.

Also found: the page's own "Recent Audit Logs" table was a 4-row
hardcoded fake array, duplicating a concept this app already has real
data for — the exact same recentActivity Phase 14 already wired into
the Dashboard's Recent Activity widget, sitting unused two clicks away.

Fixed:
- Removed "Data Policies" and "External Integrations" sections entirely,
  with a code comment explaining why (unbuilt infrastructure, not a
  wiring gap — faking either further would mean continuing to
  misrepresent security posture).
- "Recent Audit Logs" now uses the same real recentActivity from
  useData() that Phase 14 already established.
- "Quick Stats" and "Roles & Permissions" now show real counts
  (students.length, faculty.length, staff.length from real data)
  instead of fabricated numbers (1,416 / 7 / 4 / 2,847) and a fake
  "Guest Faculty" role that doesn't correspond to any real role in the
  system (only student/faculty/admin/super_admin exist).

## Fix #2: StudentPerformanceRisk.tsx — full rewrite, was 100% fake

Every one of ~15 "students" on this page (Aarav Sharma, Rahul Kumar,
etc.) was hardcoded fake data — literally commented "// Mock student
data" in the source. Meanwhile, DataContext.tsx already has real, working
risk computation (getStudentGPA, getStudentAttendance,
getStudentRiskLevel — real functions built on real attendanceRecords/
assessmentMarks, both institution-scoped since Phase 11) that this page
simply never used. The infrastructure existed; this page just never
connected to it.

Rewired to real data throughout:
- riskReasons are now generated from real thresholds with real numbers
  ("Attendance below target (72.3%, target 85%)") instead of canned
  strings.
- assessmentCompletion — real, computed from actual AssessmentMark
  records against the student's batch's real assessments.
- engagementScore — an honest composite of the two real signals above
  (attendance + assessment completion), labeled as such in the UI,
  rather than an independently fabricated number with no real backing.
- The "Performance Trend (Last 4 months)" chart was removed, not
  faked differently — no historical GPA/attendance time-series exists
  anywhere in this app (same limitation hit in Phase 18/19/21), so a
  monthly trend line had nothing real to show.

Two of the four action buttons were built for real, two honestly
disabled:
- "Flag as At Risk" — real now. Added manualRiskFlag to the
  Student model (risk is otherwise fully computed; this lets an admin
  override it for a student they have real concern about beyond what
  GPA/attendance capture) and a real PATCH
  /api/admin/data/students/:id/risk-flag endpoint, institution-scoped
  and audit-logged like every other admin write since Phase 11.
- "Notify Faculty" — real now. New POST
  /api/admin/data/students/:id/notify-faculty resolves the student's
  actual teachers from real SubjectAssignment data (same pattern as
  Phase 23's student-side "my faculty" lookup) and sends each of them a
  real notification via the existing notify() system.
- "Notify Parent" — honestly disabled with a tooltip. No parent
  accounts or parent-contact system exists anywhere in this codebase;
  building this is a separate, larger feature, not a wiring fix.
- "Add Internal Note" — honestly disabled with a tooltip, same
  reasoning — no notes-on-a-student system exists yet.

## A mistake caught and fixed during this phase

While adding the two new backend functions to adminWriteController.js,
a str_replace edit accidentally swallowed the "const updateStudent =
async (req, res) => {" function signature it was inserting new code
before, leaving an orphaned function body with a syntax error. Caught by
the routine node --check pass (never skipped, even mid-edit) before
this reached the delivered zip — fixed immediately and re-verified.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on every touched frontend file.
- Confirmed every icon import in the rewritten StudentPerformanceRisk.tsx
  is actually used (no orphaned imports left from the rewrite).
- Confirmed manualRiskFlag and phone (a real backend field that was
  simply never typed on the frontend, since toId() spreads all fields
  regardless of the frontend's declared type) were added to the frontend
  Student interface so the real data flowing over the wire is properly
  typed, not just working by accident.
- Confirmed the new notify-faculty endpoint's authorization
  (sameInstitution check) and audit logging match the exact pattern
  used by every other admin write endpoint since Phase 11, rather than
  introducing a new approach for these two.

## Still to investigate (found dead buttons, not yet fixed)
Five more pages showed buttons without onClick in this phase's sweep —
each needs the same individual investigation SystemControl/
StudentPerformanceRisk got, not a blanket fix:
- AcademicStructure.tsx — 3
- StudentManagementTableConnected.tsx — 3
- StaffManagement.tsx — 3
- Analytics.tsx — 1
- BatchesManagement.tsx — 1 (already known and correctly deferred
  since Phase 5/10 — "View Details" has no detail view to link to yet)

This phase is a checkpoint on a larger audit, not the complete Admin
panel sweep — continuing next.
