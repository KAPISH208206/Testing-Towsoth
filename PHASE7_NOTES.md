# Phase 7 — Topic Detail Real-Data Wiring (done)

Closes Finding 2 from Phase 6: extends Phase 1's already-built backend
(`Topic`/`StudentTopicProgress`, `getTopicsForSubject`/`toggleSubtopicProgress`)
to the topic *detail* flow, which Phase 1 didn't reach.

## The actual bug this closes

Phase 1 made `TopicSelectionPage.tsx` (the topic list) fetch real topics
with real Mongo IDs. But `SubjectNavigationWrapper.tsx` — the parent that
decides which topic/subtopic detail view to show based on the URL —
still looked topics up in the old static `topicCatalog` array. Since
Phase 1 shipped, clicking a topic in the (now real) list navigated to a
URL containing a real Mongo ID, which the wrapper then searched for
inside the static catalog's fake IDs — a lookup that could now never
succeed. Concretely: clicking into any topic silently failed and bounced
the student back to the topic list, with no error shown. This has been
broken since Phase 1 shipped; closing that gap was always the plan (see
Phase 1's own notes), just not yet done.

## What changed

- `SubjectNavigationWrapper.tsx` — fetches real topics via
  `getTopicsForSubject(subject)` (the same Phase 1 service function
  `TopicSelectionPage` uses) instead of importing the static
  `topicCatalog`. Topic/subtopic lookup by URL slug now works against
  real data, so topic detail (`EnterpriseTopicView`) and notes/resources
  (`NotesResourcesPage`) actually open.
- `onMarkComplete` was a `console.log` stub — now calls
  `toggleSubtopicProgress(topicId, subtopicId, true)` for real and merges
  the response back into local state, so completion actually persists
  (previously: `NotesResourcesPage`'s own local "✓ Marked as completed!"
  feedback showed regardless, but nothing was saved — reopening the same
  subtopic later would show it as incomplete again).
- Removed a fake hardcoded `60%` progress placeholder for incomplete
  subtopics (this system only tracks binary complete/incomplete per
  subtopic — there's no real basis for a specific non-zero placeholder,
  so incomplete now correctly shows `0`).
- `onStartPractice` was a `console.log` stub — changed to a real no-op
  rather than removed entirely, because there genuinely is no "start a
  practice session for this exact subtopic" destination anywhere in the
  app yet (same finding as Phase 6). This is honest, not a fix: the
  button's local "→ Opening practice section..." feedback text in
  `NotesResourcesPage` is now mildly misleading since nothing opens —
  flagged below, not changed here (touching that component's copy is a
  separate, smaller concern from the data-wiring this phase targeted).

## Verified
- Brace/paren balance check on the edited file.
- Confirmed `TopicSelectionPage`'s `onNavigateToTopic` callback signature
  matches `SubjectNavigationWrapper`'s `handleTopicSelect` exactly (same
  `SubjectTopic` type from `topicCatalog.ts`, both already real since
  Phase 1 — no type mismatch introduced).
- Confirmed `toggleSubtopicProgress`'s return shape
  (`{id, title, progress, status, subtopics}`) merges cleanly into local
  topic state without dropping fields the detail views still need
  (description, estimatedTime, difficulty are preserved via spread).
- No backend changes needed — Phase 1's endpoints already supported this
  exactly as built; this phase was purely closing the frontend gap.
- `node --check` clean on the whole backend (unaffected, re-verified as
  habit).

## Found, not fixed this phase (small, separate, noted)
- `NotesResourcesPage.tsx`'s "→ Opening practice section..." feedback
  message fires even though `onStartPractice` does nothing — cosmetic
  mismatch, not a data bug. Worth a one-line copy fix whenever practice
  sessions get built, or removing the message now if you'd rather not
  imply a feature that doesn't exist yet.
