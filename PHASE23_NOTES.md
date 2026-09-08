# Phase 23 — Full Faculty Panel Audit + Critical Cross-Panel Fix

Response to a direct request: audit every Faculty feature, button, and
card; confirm it all works and is fully connected with other panels.

## Panel structure

Faculty is genuinely compact — 7 pages, 3 contexts, no sprawling
subdirectories (unlike Student's much larger surface). Checked every
<button> across every page for a missing onClick (the reliable dead-
button signal used throughout this project) — zero found. Grepped for
console.log/TODO/alert()/empty-arrow handlers — zero found. This
matches Phase 6's earlier "genuinely solid" assessment, but this phase
verified it page-by-page rather than trusting that assessment at face
value (the same caution Phase 17 established, after Phase 9's SuperAdmin
Dashboard assessment turned out to be wrong).

Confirmed real and clean, no changes needed: Dashboard, Subjects,
Reports (computed client-side from real data — no separate backend call
needed, and legitimately so), Attendance, AI Assistant, Faculty-side
Communication.

## Critical finding #1: Assessments could never actually be created

FacultyAssessmentsPage.tsx's grading flow — the marks-entry table, the
real submitMarks call, the batch-scoped student list — was all
genuinely well-built. But Assessment.create() was never called
anywhere in the entire backend. No admin flow, no faculty flow,
nothing. A faculty member's Assessments page would show "No assessments
yet" permanently, regardless of any real classroom activity, because
there was structurally no way for an Assessment to come into existence.

This also silently broke the Reports page (which correctly computes
completion rates and assessment counts from real assessments data —
but that array was always empty) and the Dashboard's "pending grading"
banner logic.

Fixed with the natural, standard design: faculty create their own
assessments for their own classes (no new admin workflow needed).

Backend: POST /api/faculty/assessments — verifies the faculty is
actually assigned to the subject/batch (same SubjectAssignment.exists()
pattern as every other write in this controller) before allowing
creation. Also fixed a second, related bug found in the same file:
Assessment had no status field at all, so a.status === 'Published'
(checked by both this page and the Dashboard's pending-grading logic)
could never be true even before this fix — getMyAssessments never set
it on the response. Added the field (defaults to "Published" — an
assessment is live the moment a faculty member creates it; no separate
publish step exists anywhere in the UI to justify a "Draft" default).

Frontend: FacultyDataContext.tsx gained a real createAssessment
action; FacultyAssessmentsPage.tsx gained a real "+ New Assessment"
form (subject/batch picker, name, type, total marks, date).

## Critical finding #2: Student side of messaging didn't exist at all

Faculty's Communication page is real and complete — real threads, real
send, backed by a real, shared (/api/messages) backend already
permitting all four roles. But grepping the entire Student codebase for
any trace of this — sendMessage, threadId, /messages — turned up
nothing. A faculty member sending a message to a student would
succeed at the API level (a real thread, a real message, stored
correctly) and then vanish into a void: no page anywhere in the Student
app could show it, and the student had no way to reply. A core piece of
"fully connected with other panels" was entirely one-directional.

Built the missing half, mirroring Faculty's exact proven pattern:

Backend:
- Fixed a related bug in messageController.js's getThreads while in
  there: otherUserName was null for any thread the current user
  started, until the other party replied at least once (the Message
  model only stores senderName, never a recipient's name) — meaning a
  faculty member who messaged a student first would see the student's
  raw database id instead of their name, until the student responded.
  Added resolveMissingNames, which batch-resolves real names from the
  appropriate role collection (Student/Faculty/Admin/SuperAdmin) for any
  thread missing one.
- New GET /api/student/subjects/my-faculty — the real compose-target
  list students were missing. Derived from real SubjectAssignment data
  for the student's actual batch (the same collection Phase 11/12 already
  made real and institution-scoped), returning each real faculty member
  and which real subjects they teach this student.

Frontend: new MessagesPage.tsx (Student), messageService.ts, and
full navigation wiring — a new messages route segment, page-path
mapping, sidebar icon and nav entry. Registered consistently across every
file that already lists the other route segments, rather than a one-off
special case.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on every touched frontend file (7 files
  across the routing/nav chain, plus the two new files).
- Checked every <button> in all 7 Faculty pages specifically for a
  missing onClick before concluding the panel was clean — not assumed
  from the absence of console.log/TODO alone (the lesson from
  SubjectsManagement.tsx and SubjectsPage.tsx early in this project:
  a page can be entirely fake with zero stub-pattern tells).
  Confirmed createAssessment's authorization check matches the same
  SubjectAssignment.exists({facultyId, subjectId, batchId}) pattern
  already used by submitMarks/markAttendance, rather than
  introducing a new authorization approach for this one endpoint.
- Confirmed the new Student messaging page calls the exact same backend
  contract Faculty's Communication page already uses successfully
  (/messages/threads, /messages/threads/:id, POST /messages) rather
  than inventing a parallel one.
- Traced the full new route (messages) through every file that needs to
  know about it — route segment, path map, sidebar icon map, nav
  config — confirmed present in all of them, not just some.
