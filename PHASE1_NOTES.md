# Phase 1 — Real Per-Topic Tracking (done)

This closes item #1 from AUDIT_REMAINING_WORK.md ("Real per-topic tracking").

## What changed

**Backend**
- `models/Topic.js` — new. Canonical topic catalog per subjectName.
- `models/StudentTopicProgress.js` — new. Per-student completion state per topic.
- `controllers/topicController.js` — new.
  - `getTopicsForSubject` — GET, merges catalog + this student's real progress.
    Auto-creates a starter catalog the first time any subjectName is requested
    (so any subject an Admin creates works immediately, no manual seeding).
  - `toggleSubtopic` — PUT, marks a subtopic done/undone, recomputes
    progress % and status server-side.
- `routes/student_topicRoutes.js` — new, mounted at `/api/student/topics`.
- `server.js` — registers the new route module.

**Frontend**
- `services/topicService.ts` — new. Calls the two endpoints above.
- `features/subjects/components/TopicSelectionPage.tsx` — no longer imports
  the static `topicCatalog` array (which returned the same fake
  "Electromagnetic Induction" etc. topics for every subject). Now fetches
  real topics for the given `subject` name, with loading/error/empty states.

## Verified
- `node --check` clean on all new/changed backend files.
- Route registered before the catch-all in server.js, no path collisions.
- Followed existing conventions exactly (`sendSuccess`/`sendError`, `studentApi`
  wrapper, `RealSubject`-style typed service functions).
- Could not run `npm install` / `npx vite build` in this sandbox (no network
  access here) — please run the existing verification checklist
  (`node --check`, route-mount test, `npx tsc --noEmit`, `npx vite build`)
  once you pull this in, same as every other checkpoint.

## Still open from this same audit item
- `topicCatalog.ts` (the static file) is still present but unused by
  TopicSelectionPage — safe to delete once you confirm nothing else imports it.
- Subtopic-completion UI (checking a subtopic off) isn't wired to
  `toggleSubtopicProgress` yet — that lives on whatever page opens after
  `onNavigateToTopic` (topic detail view), which Phase 1 didn't touch. Wire
  the checkbox click there to `toggleSubtopicProgress(topicId, subtopicId, true/false)`.
- Admin-side topic catalog management (create/edit/reorder topics per
  subject instead of the auto-generated starter set) not built — natural
  next step once Admin panel phase is underway.
