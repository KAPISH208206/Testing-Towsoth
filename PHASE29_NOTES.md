# Phase 29 — FacultyRating: Fully Real, Including a New Student-Facing Feature

Completes the pair flagged at the end of Phase 27/28. Larger than
StaffPerformance because the real FacultyRating model requires a
studentId — this genuinely needed a new Student-facing capability, not
just an Admin-side fix.

## Design decisions

- Where students rate from: added to the real Messages page
  (Phase 23) rather than building new routing/navigation infrastructure
  for what's a compact, occasional action. The Messages page already
  fetches the student's real faculty+subject list for the compose
  dropdown — a "Rate My Teachers" panel reusing that same real data was
  a natural fit, not a new feature bolted on awkwardly.
- One rating per student+faculty+subject+academic year, upsertable:
  a student can revise their own rating rather than being blocked
  outright by a duplicate-submission error. Academic year is computed
  server-side (April-March cycle) rather than asked of the student, to
  avoid inconsistent free-text formats.
- Real relationship verification: submitting a rating checks a real
  SubjectAssignment actually links this faculty, this subject, and the
  student's real batch — the same "is this actually your teacher"
  verification pattern already used for messaging (Phase 23) and Study
  Circles (Phase 21), not a client-trusted claim.
- Averaged, not "latest": the Admin overview shows each faculty
  member's average across all their real ratings, not just the most
  recent one — a teaching-quality rating reflects accumulated student
  experience over a term, unlike a staff performance review's
  point-in-time snapshot (Phase 28's design, correctly different from
  this one for that reason).
- Dropped researchPapers/patents from the old fake UI entirely —
  those map to the ResearchPaper/Patent models flagged dormant (no
  creation flow) back in Phase 11, a separate and larger gap than a
  rating dimension; conflating them into this fix would have meant
  either fabricating numbers or silently ignoring a second real gap.

## What changed

Backend:
- EvaluationModels.js — institutionId added to FacultyRating in
  Phase 28 already covers this model too.
- GET /api/student/subjects/my-faculty — extended (not replaced) with
  a new subjectAssignments: {subjectId, subjectName}[] field per
  faculty member, needed to submit a rating tied to a specific subject.
  Kept the existing subjects: string[] field unchanged so Phase 23's
  Messages page compose dropdown, which already depends on that exact
  shape, doesn't break.
- POST /api/student/subjects/faculty-ratings — real submission, with
  the real SubjectAssignment check above. Computes overallRating as
  the average of the four real dimensions.
- GET /api/admin/data/faculty-ratings — real aggregate overview: every
  real faculty member with their real average ratings (or null fields
  and ratingCount: 0 if nobody's rated them yet).

Frontend:
- messageService.ts — type extended to include subjectAssignments.
- facultyRatingService.ts — new, submits a rating.
- MessagesPage.tsx — new "Rate My Teachers" panel (every real
  faculty+subject the student actually has) and a real rating modal
  (four 1-5 sliders, matching the real schema's dimensions, plus
  optional comments).
- useFacultyRatingData.ts + FacultyRating.tsx — same real-rewrite
  pattern as Phase 28's StaffPerformance: real data, real department
  filter (derived from actual values, not a guessed list), faculty with
  zero ratings shown honestly rather than hidden or padded with
  fabricated numbers.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on all five touched/new frontend files.
- Confirmed the extended getMyFaculty response didn't break Phase 23's
  Messages page: the new subjectAssignments field was added, and the
  existing subjects: string[] field consumed by the compose dropdown
  was left completely unchanged — checked the actual consuming code
  before extending the shape, not assumed safe.
- Confirmed every icon imported in the rewritten FacultyRating.tsx is
  actually used, this time checking total mentions rather than a single
  narrow pattern (the exact miss that happened with Star in Phase 28).
- Confirmed Faculty's frontend type actually has department/
  designation fields before relying on them in the new hook, rather
  than assuming the shape.
- This phase's multi-function backend insertions used the "match a
  larger, already-unique surrounding block" approach adopted after
  Phase 24/28's swallowed-signature mistakes, and both insertions
  (getMyFaculty extension, getFacultyRatingsOverview addition)
  passed node --check clean on the first attempt — no repeat of that
  specific error this phase.

## Where this leaves the FacultyRating/StaffPerformance thread
Both pages flagged at the end of Phase 27 are now fully real, including
their previously-nonexistent creation flows. Combined with Phase 23's
messaging fix, the Student app now has three real peer/faculty-facing
capabilities that didn't exist at the start of this audit: messaging
teachers, rating teachers, and (from the Community phases) asking peers
questions, joining study circles, and sharing strategy write-ups.
