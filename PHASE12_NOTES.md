# Phase 12 — Cross-Panel Linking Audit, Continued

Same lens as Phase 11 — does data and control actually flow correctly
*across* roles, not just work in isolation — extended to Faculty/Student
data isolation and a second "SuperAdmin control that turned out to be
cosmetic."

## Faculty data isolation: mostly already correct, one real gap closed

Audited every faculty endpoint (`facultyController.js`) for the same class
of bug fixed in Phase 11. Good news first: `getMySubjects`, `getMyStudents`,
`getMyAssessments`, `submitMarks`, `getAttendance`, `markAttendance`,
`getInsights` all correctly verify `SubjectAssignment.exists({facultyId,
...})` before allowing any read or write — a faculty member genuinely
cannot touch a batch/subject they're not assigned to. This part was built
correctly from the start.

The gap: `submitMarks` and `markAttendance` verify the *faculty* is
assigned to the batch/subject, but never verified that the `studentId`s
inside the request body actually belong to that batch. A faculty member
assigned to Batch A could submit grades or attendance for any student id
in the entire database — including students in a different batch, or (pre
Phase 11's institution fix) a different institution entirely — since
nothing checked enrollment before writing the record. Fixed: both
endpoints now verify every submitted studentId is actually enrolled in
the relevant batch before writing anything, rejecting the whole request
with a clear error if any aren't.

Also checked every student-facing controller (plannerController.js,
taskController.js, testController.js, subjectController.js,
topicController.js) for the mirror-image bug — a client-supplied
studentId overriding req.user._id. Grepped for
req.body.studentId/req.query.studentId/req.params.studentId across every
controller: zero hits. Every student action is consistently scoped to the
authenticated user's own id with no client override path. Correct by
construction here.

## Second cosmetic SuperAdmin control, found and fixed: feature toggles

Same investigative question as Phase 11's suspend-button finding, applied
to toggleInstitutionFeature: does this control actually gate anything?
Confirmed featuresEnabled (the array it writes) is never read anywhere
else in the entire backend — six real toggles (Attendance Tracking,
Timetable Management, AI Content Scoring, Advanced Analytics, Research
Tracking, Custom Integrations) that had zero effect regardless of on/off
state. Also confirmed createInstitution does correctly store
featuresEnabled from the onboarding wizard — so the data was real, just
never enforced.

Added requireFeature(featureId) — a small route-level middleware in the
same shared utils/institutionScope.js from Phase 11 — and wired it to the
two features with real, active backend logic worth gating:
- attendance -> GET /me/attendance, POST /attendance
- ai-scoring -> POST /ai/generate (the real Anthropic integration — the
  one costing real API money per call, exactly the kind of thing a SaaS
  platform has a genuine business reason to gate behind a plan)

Deliberately did not gate timetable or research (confirmed in Phase 11:
no creation flow exists anywhere for either yet — gating a feature that's
already fully dormant closes nothing real) or analytics/
custom-integrations (no single clear enforcement point exists yet —
"analytics" could reasonably mean several different endpoints across
three different panels, and picking one arbitrarily would be guessing at
a scope decision, not closing a defined gap).

requireFeature fails open (allows the request) when the requester has no
institutionId or no matching Institution record — this matters for
backward compatibility: existing/demo accounts predating real institution
assignment aren't newly blocked by this; only institutions with a real
Institution record that explicitly excludes a feature are.

## Verified
- node --check clean on every backend .js file in the repo.
- Confirmed both new checks (submitMarks, markAttendance) reject the
  whole request on any invalid studentId rather than silently dropping
  the invalid ones — a partial silent success would be more confusing
  than a clear rejection.
- Confirmed the frontend's existing error handling on both
  FacultyAIAssistantPage.tsx and FacultyAttendancePage.tsx already
  surfaces any non-"not configured" error as a plain toast — the new 403
  responses display cleanly with zero frontend changes needed, same
  integration pattern as Phase 11's institution-suspension check.
- Grepped every student-facing controller for a client-overridable
  studentId — none found.

## Left as-is, on purpose
- timetable, research, analytics, custom-integrations feature toggles
  remain unenforced — noted above why each is a genuine scope decision
  rather than a mechanical fix, consistent with how Phase 9/11 handled
  comparable "needs a product decision" gaps.
- The institution-suspension check (Phase 11) covers login and token
  refresh; this phase's studentId-enrollment check covers grade/attendance
  writes specifically. Broader "does every write endpoint validate every
  foreign-key relationship it touches" is a larger, ongoing category —
  these were the two with a concrete, demonstrated exploit path, not
  necessarily the only two that could ever exist.
