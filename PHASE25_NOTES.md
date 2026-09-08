# Phase 25 — Admin Panel Audit, Continued: 3 More Pages Fixed + 1 Orphaned File Found

Continues Phase 24's checkpoint. Investigated the remaining flagged
pages (AcademicStructure, StudentManagementTableConnected, StaffManagement,
Analytics) individually rather than applying a blanket fix — same
discipline as Phase 24.

## Fix #1: AcademicStructure.tsx — was fully fake, now real

Entirely hardcoded nested Stream -> Batch -> Subject data (fake stream
names, fake faculty like "Dr. Sharma"/"Dr. Patel"), duplicating a
hierarchy this app already has real, dedicated CRUD pages for
(Streams/Batches/SubjectsManagement, made real back in Phase 5). Rather
than re-implementing full CRUD a second time in this overview page,
wired it to real data (streams/batches/subjects/subjectAssignments/
faculty from useData(), real faculty names resolved through real
assignments) and routed its action buttons ("Add Stream," "Manage,"
"Assign Faculty," "Add Batch") to the existing real dedicated pages —
avoids duplicating CRUD logic, treats this page as what it actually is:
a navigational overview, not a second copy of the same forms.
pageRegistry.tsx updated to pass navigate through
('academic-overview': (navigate) => <AcademicStructure onNavigate={navigate} />),
matching the pattern already used for the real Dashboard.

## Discovery: an entire earlier phase's fix was applied to dead code

Investigating StudentManagementTableConnected.tsx's dead buttons led to
a bigger finding: StudentManagement.tsx — the file Phase 5 spent real
effort rewiring from fake mock data to real data — is never imported
anywhere except by itself. It's completely unreachable. The actual
live, registered page ('student-management' in pageRegistry.tsx) has
always been StudentManagementTableConnected.tsx, a different file this
project never touched until now. Phase 5's work wasn't wrong — the
rewiring itself was correct — it was just applied to a file nothing ever
renders. Noting this plainly rather than leaving it undiscovered: it's a
real gap in earlier verification (route/registry reachability wasn't
checked at the time), and it's the same category of mistake Phase 15
already caught once for a duplicate leaderboard component — this is the
second instance of that specific failure mode, now on the Admin side.

## Fix #2: StudentManagementTableConnected.tsx (the actual live page) — 3 dead buttons wired

Confirmed this page's underlying hook (useStudentManagementTableData)
was already genuinely real (useData(), real getStudentGPA/
getStudentAttendance/getStudentRiskLevel) — only the buttons
themselves were unwired:
- "View detailed report ->" (on the at-risk banner) now navigates to
  Phase 24's freshly-real StudentPerformanceRisk page — real
  cross-linking between two pages that both work with real data now.
- "Export" — real CSV export of the currently-filtered view, same
  pattern used throughout this project since Phase 10.
- The per-row "..." menu had no dropdown at all — built one, with real
  Activate/Deactivate and Remove actions wired to updateStudentRecord/
  deleteStudentRecord (both already real, already institution-scoped
  since Phase 11).

## Fix #3: StaffManagement.tsx — was fully fake, now real

Same pattern as AcademicStructure: the page's own data hook
(useStaffManagementData) sourced from a hardcoded allStaffSeed array,
never useData()'s real staff. Rewired the hook to map real Staff
records. Two fields — employmentType (Permanent/Contract) and
attendance — were dropped rather than faked: neither has any real
backing anywhere in this system (AttendanceRecord is scoped to student
batches only; no staff employment-type field exists on the backend
model), so keeping them would mean continuing to show fabricated numbers.
Department/role filter dropdowns now derive their options from real
distinct values in the data instead of a fixed guessed list. Wired the
same three actions as the student page: real "Add New Staff" (inline
form, calls the already-real createStaff), real Export, and a real
row-action menu (Activate/Deactivate/Remove, via updateStaffRecord/
deleteStaffRecord).

## Found, not fixed this phase: Analytics.tsx

Same severity class as Phase 24's SystemControl finding — not just
missing data, but a page titled "Institutional analytics with
predictive AI insights" that is, in its entirety, static hardcoded
numbers (GPA 7.84, attendance 87.3%, etc.) with zero backend connection
and zero actual AI involvement anywhere. Confirmed via the same check
used all phase (useData()/adminApi usage count = 0 across the whole
174-line file). This needs its own dedicated phase — building real
institutional-level analytics (aggregating across the real students/
faculty/attendance/assessment data this app now has) is a genuinely
substantial rebuild, not a quick wiring fix, and deserves the same
individual attention every other page in this audit got rather than
being rushed into an already-large phase.

## Verified
- node --check clean on every backend .js file (unaffected this
  round — every fix here was pure frontend wiring against already-real,
  already-verified backend endpoints).
- Brace/paren balance check on every touched frontend file.
- Confirmed PageKey/NavigateToPage types match exactly between the
  new onNavigate props added to AcademicStructure and
  StudentManagementTableConnected and what pageRegistry.tsx actually
  provides — not assumed.
- Confirmed the actual registered page key for the risk page is
  'student-performance' (checked pageRegistry.tsx directly) rather
  than guessing at a plausible-sounding key.
- Grepped for every remaining employmentType/staff.attendance
  reference after removing those fields — zero left, both the type
  definition and every consumer were updated together.
- Confirmed StudentManagement.tsx's unreachability by grepping for any
  import of it anywhere in the codebase — found none beyond its own file,
  not inferred from the registry alone.
