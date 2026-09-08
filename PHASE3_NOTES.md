# Phase 3 — FacultyManagement Wiring + AssignSubjectModal (done)

Closes the audit's "FacultyManagement admin wiring" item.

## What changed

**Backend**
- Fixed a pre-existing bug in `createSubjectAssignment`: every sibling
  create-endpoint in `adminWriteController.js` shapes its response with
  `toId()` (Mongo `_id` → `id`), this one didn't — it would have handed
  the frontend a raw `_id` instead of `id` the moment anything actually
  called it.
- Fixed a real, deeper gap in `createFaculty`: `AddFacultyModal.tsx` has
  always let an admin pick subjects + batches while creating a faculty
  member, but that selection was only ever stored as flat arrays on the
  `Faculty` document. **Nothing else in the app reads those arrays** — the
  entire FacultyManagement table, its stats, subject distribution, and
  teaching-load numbers all read from the separate `SubjectAssignment`
  collection. A newly-created faculty member showed 0 subjects and 0
  batches everywhere, no matter what was picked at creation. `createFaculty`
  now also creates real `SubjectAssignment` records — pairing each selected
  subject with whichever selected batch(es) it actually belongs to (a
  subject scoped to one batch pairs with that batch; a subject scoped to
  "all batches" pairs with every batch selected in the form).

**Frontend**
- `DataContext.tsx` — added `createSubjectAssignment` and
  `deleteSubjectAssignmentRecord`, following the exact pattern already
  used for faculty/students/staff. These didn't exist before, which is
  why nothing could ever call the backend's (correct, already-existing)
  assignment endpoints.
- `AssignSubjectModal.tsx` — new. Shows a faculty member's real current
  assignments (subject + batch, pulled from `subjectAssignments`) with a
  working remove button, plus a batch→subject cascading form to add a new
  one — same UX pattern `AddFacultyModal` already uses for its own
  batch/subject selection, kept consistent.
- `FacultyManagement.tsx`:
  - `onRowClick` was a dead `console.log` stub — now opens
    `AssignSubjectModal` for the clicked faculty member.
  - The pagination bar was entirely fake: "Showing 1-10 of X" while the
    table actually rendered every row unpaginated, and the "2"/Next/
    Previous buttons had no handlers at all. Replaced with real
    client-side pagination — Previous/Next actually change what's shown,
    the count reflects the real filtered set, and page state resets to 1
    when the search or department filter changes (and self-clamps if the
    filtered set shrinks for any other reason, e.g. after a faculty
    member is deleted).

## Verified
- `node --check` clean on every backend `.js` file in the repo.
- Brace/paren balance check on every touched frontend file.
- Traced every new/changed response shape against its consumer, same as
  prior phases.
- Same sandbox limitation as Phases 1–2: no network here, so
  `npm install` / `npx tsc --noEmit` / `npx vite build` could not be run.
  Please run those once you pull this in.

## Still open (noted, not in scope for this phase)
- `updateFaculty` is a generic passthrough and doesn't get the same
  subjects/batches → SubjectAssignment treatment, because no current
  frontend "edit faculty" flow sends `subjectIds`/`batchIds` through it —
  there's no active bug path today, but if an edit-faculty UI is built
  later that does collect these, it'll need the same fix `createFaculty`
  just got.
- No subject/batch "unassign in bulk" or reassign-across-faculty flow —
  `AssignSubjectModal` covers add-one/remove-one, which is what the audit
  asked for.
