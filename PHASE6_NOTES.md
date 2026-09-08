# Phase 6 — Student Panel Audit (small real fix + major findings, honestly scoped)

## What actually shipped this phase

Three identical dead-code cleanups in `PlanJourneySidebar.tsx`,
`TestsGuidelinesSidebar.tsx`, `TowsothGlobalSidebar.tsx`: the "Back to
Dashboard" button already worked correctly in practice (all three parent
workspaces — `PlanJourneyWorkspace`, `TestsGuidelinesWorkspace`,
`TowsothGlobalWorkspace` — already pass `onNavigateToDashboard` correctly).
But the fallback branch for when that prop *isn't* provided was a raw
`console.log` on every single click (even when working) plus a browser
`alert('...not connected')` that would surface to a real user if a future
refactor ever dropped the prop. Replaced with a plain `onNavigateToDashboard?.()`
— same working behavior today, no debug noise, no landmine for later.

Also deleted one harmless artifact: an empty directory literally named
`{services,contexts,components/layout,components/pages,hooks,types,styles}`
under `src/faculty` — leftover from a `mkdir -p {...}` brace-expansion that
didn't expand in whatever shell created it originally. Empty, unused,
gone.

## Faculty panel: audited, genuinely solid, nothing to fix

Full pass across all 7 pages (1100+ lines) plus the AI Assistant backend.
Every page calls real `facultyApi`/`useFacultyData()`. Zero hardcoded mock
arrays, zero `TODO`/dead-stub patterns. The AI Assistant is a real
Anthropic API integration (proper prompt engineering per content type,
graceful `503` fallback if no API key configured) — not a stub. Backend
routes confirmed mounted and matching every frontend call. Reported as-is
rather than manufacturing busywork.

## Student panel: two major fake-feature findings, correctly NOT rushed

A stub scan turned up 7 files total. Three were the sidebar fix above.
The remaining four are not quick wiring fixes — they're either connected
to one large, sophisticated, entirely-fake subsystem, or are genuinely
unbuilt features with no existing pattern to wire into. Both are real
enough, and large enough, to warrant their own dedicated phases rather
than a rushed partial fix bolted on here.

### Finding 1 (large): `SubjectsPage.tsx` — the whole "Subject Mastery System" runs on fake data

This is the student's main Subjects page: weak-concept gap-fixing,
learning loops (watch/practice/revise/test), AI-generated study
recommendations, error-pattern intelligence, concept-dependency alerts —
a large, polished, fully-built UI. All of it reads from
`getSubjectsPageSubjects()`, which the codebase's own source comment
already flags: *"remain re-exported from the old fake source since no
currently-live component actually consumes them."* That comment is now
**stale** — `useSubjectsData()` → `SubjectsPage.tsx` does consume it, live,
as the primary data source for a page every student sees. Meanwhile
`getMySubjectsCourses` (a sibling function in the same file) genuinely is
backend-connected — so the fix isn't building a backend from scratch, it's
figuring out which of `learningLoop`/`weakClusters`/`trend`/
`personalizedPlan`/etc. can be honestly derived from real data (some,
like watch/practice/test counts, likely map to real progress tracking;
others, like AI-generated recommendations and dependency-impact scores,
need actual design decisions about what's realistic to compute vs. what
needs a new backend surface). That scoping work alone is substantial —
this needs its own phase, not a rushed patch.

### Finding 2 (medium): topic detail view still depends on the static catalog Phase 1 didn't reach

Phase 1 made `TopicSelectionPage.tsx` (the topic *list*) real. But
`SubjectNavigationWrapper.tsx` — the parent that decides which topic/
subtopic is currently open by looking it up via slug — still does that
lookup against the old static `topicCatalog` import, not the real
backend. So `EnterpriseTopicView`/`NotesResourcesPage` (what a student
actually sees after clicking into a topic) still show fake topic content
underneath, and that's *why* `onMarkComplete`/`onStartPractice` on
`NotesResourcesPage` are dead stubs — there's no real subtopic ID flowing
through to call the `toggleSubtopicProgress` endpoint Phase 1 already
built. The backend is ready; this wrapper just needs to fetch real topics
by subject (same call `TopicSelectionPage` already makes) instead of
importing the static catalog, and thread the real subtopic ID down. Well
scoped, directly extends Phase 1, good candidate for the next phase.

### Findings 3 & 4 (smaller, but genuinely unbuilt — not wiring gaps)
- **Header search** — no search index, no results page, no route exists
  anywhere in the student panel. A real fix means building a small new
  feature (even a minimal client-side filter across enrolled subjects),
  not connecting an existing dead pipe.
- **`onReviewAnswers`** (`RecentResultsSection.tsx`, and also
  `TestsPage.tsx`/`TestWindowPage.tsx` — same empty no-op in all three) —
  a real "review your answers" view needs per-question response data
  (the student's answer, correct answer, explanation) to actually exist
  somewhere retrievable. Not verified to exist in the backend at all.
- **`EnhancedLearnSection.tsx` lesson actions** — the code's own comment
  admits it: *"In real app, would open lesson player in new workspace."*
  No such workspace exists yet.

## Verified
- Brace/paren balance check on all three edited sidebar files.
- Confirmed via grep that all three parent workspaces already pass
  `onNavigateToDashboard` correctly — the fix is a genuine cleanup, not a
  behavior change.
- Traced `getSubjectsPageSubjects`'s "fake" claim against actual current
  usage (`useSubjectsData` → `SubjectsPage.tsx`) rather than trusting the
  stale source comment at face value.

## Recommended phase order from here
1. **Topic detail real-data wiring** (Finding 2) — smaller, directly
   extends Phase 1's already-built backend, clear scope.
2. **SubjectsPage "Mastery System" redesign** (Finding 1) — larger, needs
   real design decisions about which fake fields map to real data vs.
   need new backend work, before any code gets written.
3. Search / lesson player / answer review — genuinely new features, each
   deserving its own scoping conversation about how much backend work
   they need.
