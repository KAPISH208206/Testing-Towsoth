# Phase 8 — SubjectsPage "Mastery System": Real Root Cause Found and Fixed

Closes Finding 1 from Phase 6. This turned out to be a much better outcome
than the "large design problem" it looked like initially.

## What this actually was

Not a design problem. The backend for exactly this feature already
existed, fully built: a `Subject` model (mastery, trend, currentFocus,
chapter, weakClusters, learningLoop, retention, lastStudied — matching the
frontend's fake data shape almost field-for-field), a real
`GET /api/student/subjects` endpoint, and a test-submission flow
(`testController.js`) that automatically recalculates mastery/trend/
weakClusters/lastStudied every time a student submits a test result.

The actual bug: **nothing anywhere in the codebase ever created the
initial `Subject` documents.** The test-submission flow only *updates* a
Subject if one already exists (`Subject.findOne(...)`, no create), and
nothing else — no student-creation flow, no seeder, nothing — ever
created one. So `GET /api/student/subjects` returned an empty array for
every student, forever, even after they'd taken tests. The system was
correctly designed and correctly wired; it just never got its first data.

## What changed

**Backend**
- `subjectController.js` — `getSubjects` now lazy-seeds one `Subject` doc
  per real enrolled subject (from `AdminSubject`, scoped to the student's
  batch, same pattern Phase 1 used for Topics) the first time a student
  has none — zeroed-out stats (0 mastery, empty weakClusters, all-zero
  learningLoop), not fake numbers. Every subsequent test result then
  updates them for real, exactly as the existing flow already intended.
- `testController.js` — the mastery/trend update step used to silently
  no-op if no Subject doc existed for that name (`if (subject) {...}`,
  and `subject` was always `null` in practice). Now creates one if
  missing, so a test for a subject outside the initial batch-scoped seed
  (e.g. an elective) still updates correctly instead of silently doing
  nothing.

**Frontend**
- `services/subjectService.ts` — added `getSubjectsPageSubjects()` and
  `getOptimizedStudyOrderReal()`, both built on the already-real
  `getRealSubjects()` (which `getMySubjectsCourses`, a sibling function,
  was already using). Includes a relative-time formatter
  (`formatLastStudied`) so a real ISO timestamp displays as "2 hours ago" /
  "Yesterday" / "Not started yet" the same way the old fake data did.
  `getOptimizedStudyOrderReal` replaces a fixed, hand-authored 3-item list
  that named specific subjects/topics for every student regardless of who
  was looking — the real version ranks by actual lowest mastery instead.
- `features/subjects/services/subjectService.ts` (the barrel/wrapper file)
  — now re-exports the real versions instead of the fake ones for
  `getSubjectsPageSubjects`/`getOptimizedStudyOrder`. This is the exact
  gap the file's own source comment had flagged as still-fake — that
  comment is now accurate again instead of stale.
- Fixed the `id: number` → `id: string` type mismatch this surfaces
  (`SubjectsPageSubject`, `AnalyticsView`'s subject prop, `SubjectsPage`'s
  `selectedSubject` state) — the old fake data used sequential numbers
  1–4; a real Subject document's id is a Mongo ObjectId string.

## Verified
- `node --check` clean on the whole backend.
- Brace/paren balance check on every touched file.
- Traced every place `.id` is used on a subject object across
  `SubjectsPage.tsx` and its child components (`AnalyticsView`,
  `PracticeWorkspace`, `MicroFixSession`, `LearningLoopPanel`) to confirm
  the string-id change doesn't break anything — only two files actually
  read the field, both fixed.
- Confirmed no other live component still imports the old fake
  `getSubjectsPageSubjects`/`getOptimizedStudyOrder` from
  `features/student/subjects/subjectsService.ts` — only
  `getMySubjectsLearningTabs`/`getMySubjectsStudentData` (intentionally
  left as-is, see below) still come from there.
- `recursiveLearningEngine.ts`/`learningCoachLlm.ts` (the AI narrative
  generators layered on top of this page) don't reference `.id` at all —
  they work correctly with real data with no changes needed.

## Left as-is, on purpose
- `getMySubjectsLearningTabs` (tab labels) and `getMySubjectsStudentData`
  (a small streak/accuracy summary strip) are still fake. Both are
  presentational rather than the subject's actual progress data, and
  `getMySubjectsStudentData`'s fields (study streak, recent accuracy)
  would need their own real tracking to back — smaller, separate scope
  from what this phase targeted.
- The now-fully-dead `getSubjectsPageSubjects`/`getOptimizedStudyOrder`
  functions still physically exist in
  `features/student/subjects/subjectsService.ts` (just no longer
  re-exported anywhere live). Left in place rather than deleted, since
  that file also holds the two functions being kept and editing it
  carried more risk than value for a pure dead-code removal.
