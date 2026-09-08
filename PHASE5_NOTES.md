# Phase 5 — Admin Panel CRUD: Subjects/Streams/Batches + StudentManagement (done)

Closes the concrete list logged at the end of Phase 4 (Subjects/Streams/
Batches save-delete-archive were fake, StudentManagement's row click was a
dead stub — same bug class as FacultyManagement, fixed in Phase 3).

## What this turned out to actually be

The three management pages (`SubjectsManagement.tsx`, `StreamsManagement.tsx`,
`BatchesManagement.tsx`) weren't just missing a few handlers — none of them
used `useData()` at all. Each had its own fully hardcoded local mock array
for streams/batches/subjects, completely disconnected from the real backend.
The good news: `DataContext.tsx` already had every CRUD function needed
(`createStream`/`updateStreamRecord`/`deleteStreamRecord` and the Batch/
Subject equivalents) — they already worked, nothing on any page ever called
them. So this phase is a full rewire (mock data → real data) on all three
pages, not just wiring a couple of buttons.

## What changed

**Backend**
- `deleteSubject` had no dependency guard at all — unlike `deleteStream`/
  `deleteBatch`, which correctly block deletion when batches/students still
  reference them. Deleting a subject that a faculty member is actively
  assigned to would have orphaned that `SubjectAssignment` record. Added
  the same guard: blocks with a 409 if any assignment still references the
  subject, telling the admin to remove those first.

**Frontend — all three now read/write real data**
- `StreamsManagement.tsx` — real `streams`/`batches`/`students` from
  `useData()`. `batchesCount`/`studentsCount` (fake fields on the old mock
  `Stream`) are now derived live via `getBatchesByStream`/filtering
  `students`. Save creates/updates through `createStream`/
  `updateStreamRecord`. "Archive" now actually calls `updateStreamRecord(id,
  {status: 'Archived'})` — a soft status change, not a hard delete, since
  the real `Stream.status` field already supports it and the backend's
  `deleteStream` is a genuine irreversible hard-delete meant for a
  different purpose. **The "Restore" button for archived streams had no
  `onClick` at all before this phase** — now wired to
  `updateStreamRecord(id, {status: 'Active'})`.
- `BatchesManagement.tsx` — same treatment. `enrolled`/`subjectsCount`/
  `streamName` (all fake fields on the old mock `Batch`) are now derived
  from real `students`/`subjects`/`streams`. Archive same soft-status
  pattern as Streams, guarded by real enrolled-student count instead of a
  fake one.
- `SubjectsManagement.tsx` — same treatment, plus one real design decision:
  the old mock `Subject` had `hasAttendance`/`hasAssessments` booleans used
  to decide whether delete needed a warning. Neither field exists on the
  real `Subject` (there's no attendance/assessment tracking surfaced in
  `DataContext` to check against), so fabricating that distinction would
  have meant lying about data the app doesn't actually have. Delete now
  always shows a real confirmation dialog before calling the real
  `deleteSubjectRecord` — honest, and backed by the new server-side
  dependency guard above. Faculty assignment display (`facultyName`) is
  now derived from the real `SubjectAssignment` collection wired in Phase
  3, not a fake field on the subject itself.
- `StudentManagement.tsx` — same two bugs as FacultyManagement (Phase 3):
  dead `onRowClick` console.log, and a pagination bar that claimed
  "Showing 1-5 of X" while rendering every row unpaginated with
  non-functional Previous/Next. Both fixed the same way. Row click now
  opens a new `StudentDetailModal.tsx` (real data: attendance, GPA, risk
  level, batch/stream, contact info — all from `useData()`).

## Verified
- `node --check` clean on the whole backend.
- Brace/paren balance check on every touched file.
- Every `DataContext` function signature this phase relies on
  (`createStream`/`updateStreamRecord`/`deleteStreamRecord`, the Batch/
  Subject equivalents, `getStudentById`, `getStreamById`, etc.) was read
  directly from `DataContext.tsx` and cross-checked against the backend
  route file (`adminWriteRoutes.js`) — not assumed from naming
  conventions.
- Grepped for every removed fake field (`.batchesCount`, `.studentsCount`,
  `.enrolled`, `.subjectsCount`, `.streamName`, `.batchName`,
  `.facultyName`, `.hasAttendance`, `.hasAssessments`, `.facultyId` on
  Subject) across each rewritten file — zero leftover references.
- Same sandbox limitation as every prior phase: no real `tsc`/`vite build`
  could be run here (no network for `npm install`).

## Found, not fixed this phase
- `BatchesManagement.tsx`'s "View Details" button on completed batches has
  no `onClick` — a new discovery mid-phase, not in the original list.
  There's no batch-detail view built anywhere yet, so wiring it means
  building a new component, not just connecting a handler — leaving it for
  a dedicated pass rather than bolting on something rushed.
- "More Filters" and "Export" buttons on `StudentManagement.tsx` are
  still inert — Export in particular needs real CSV-generation logic,
  which is its own scoped task.
