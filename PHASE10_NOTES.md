# Phase 10 — Corrected Coverage Assessment + Two More Real Fixes

## Correction to the percentage question

Earlier in this conversation I flagged Tests/Exams as "uncertain, not
verified" based on a shallow grep inside `TestsPage.tsx`/`TestWindowPage.tsx`
directly, which found zero API calls. That grep was too shallow — it
missed that these pages import their data through service functions
(`getUpcomingTests`, `getCompletedTests`, `submitTestResult` from
`@/services/testService`), which **are** real (`/tests/upcoming`,
`/tests/completed`, `/tests/submit`). Tests list + submission is real,
not unverified. Correcting the record rather than leaving a stale
under-estimate.

The one real gap in that area, confirmed: `RecentResultsSection.tsx` (the
same file with the dead `onReviewAnswers` stub logged in Phase 6) builds
its detail/breakdown view via `buildMockTestResults()` — a mock
reconstruction, not real stored per-question answers. This is *why*
`onReviewAnswers` has nowhere real to go yet: there's no real per-question
response data being fetched, only a client-side mock rebuild from the
summary. Same finding as Phase 6, now with the root cause identified.

## Two more real fixes (small, closing out Phase 5's leftover list)

- `StudentManagement.tsx` — **Export** was a fully dead button (no
  `onClick` at all). Built a real client-side CSV export from `tableData`
  — no backend needed, since the real data (from Phase 5's rewiring) is
  already fetched client-side. Exports exactly what's currently visible
  (respects the active search/filter), not the whole unfiltered list.
- `StudentManagement.tsx` — **More Filters** genuinely has no
  additional-criteria UI to wire (the one filter dropdown that exists
  already works). Rather than leave it clickable-but-dead, changed it to
  a visibly disabled button with a tooltip explaining why — honest about
  the gap instead of silent about it.
- `BatchesManagement.tsx`'s "View Details" — checked again, confirmed
  still correctly deferred: no batch-detail view exists anywhere to wire
  it to, and reusing the edit-batch modal for a *completed* batch risked
  allowing inappropriate edits to closed records. Left as-is rather than
  bolting on something half-right.

## Where the honest percentage stands now

Not a single number — still not honest to give one for an 85k+ line
codebase where a meaningful fraction (Notifications, Community,
Career/Global/Settings features, full RevisionPlanPage) remains
unaudited. Updated picture:

**Confirmed real**: Backend core, all of Admin (student/faculty/subject/
stream/batch CRUD, joining links, branding, faculty-subject assignment),
all of Faculty panel, Student topic-tracking + Subjects Mastery System +
Leaderboard + enrollment + **Tests list/submission (corrected this
phase)**, SuperAdmin core (Dashboard/Institutions/Users/Plans/Audit Logs/
Active Sessions).

**Confirmed still fake/unbuilt**: SuperAdmin's other 8 sections (Roles,
Billing, AI Control, Compliance, Config, Governance, Logs, Emergency —
no backend exists for any), Student search, answer-review detail,
lesson player, a couple of small presentational-only tabs on the Subjects
page.

**Still genuinely unaudited**: Notifications (no dedicated feature found
at all in a repo-wide search — may not exist as a system), Community
feature (only a `types.ts` file exists, likely unbuilt), most of
`RevisionPlanPage.tsx` (539 lines, only one confirmed real API call —
unclear how much of the rest is real vs. static), Career/Global/Settings
feature folders (not opened at all yet).

## Verified
- Brace/paren balance check on the touched file.
- Traced the CSV export's data source back through `useStudentManagementData.tsx`
  to confirm `tableData`'s plain-text fields (`risk`, `trend`, not just
  their JSX badge/icon versions) are actually present via the `...student`
  spread, so the export doesn't silently produce `[object Object]` cells.
- No backend changes this phase — nothing to re-verify there.
