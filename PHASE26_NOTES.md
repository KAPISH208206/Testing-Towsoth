# Phase 26 — Analytics.tsx: Fully Real, Including Genuine AI Insights

Fixes the page flagged at the end of Phase 25. Also: a mid-phase sandbox
reset happened during this work (the container's working filesystem
cleared unexpectedly). Noting exactly what that did and didn't affect,
since it's the kind of thing that should be surfaced plainly rather than
silently worked around.

## What the reset affected

Every prior phase's zip (1 through 25) was already delivered to
/mnt/user-data/outputs/ and confirmed intact after the reset — none of
that work was at risk. What was lost: the in-progress Phase 26 edits that
existed only in the container's live working directory, not yet zipped
or delivered. Recovered by extracting the most recent delivered zip
(Phase 25's) back into the working directory — confirmed it matched the
expected cumulative state (spot-checked Phase 23's MessagesPage.tsx and
Phase 25's real AcademicStructure.tsx were both present) — then redid
the Phase 26 changes from scratch, since the code for them was still
fully specified in this conversation. No work is missing from what
follows; this is a complete, verified Phase 26, not a partial recovery.

## The fix: Analytics.tsx, previously entirely fake

Same severity class as Phase 24's SystemControl finding — a page titled
"Institutional analytics with predictive AI insights" that was, in
its entirety, hardcoded numbers with zero real AI involvement anywhere,
including a fabricated insight naming a specific fake faculty member
("Dr. Sharma's teaching methods showing 18% higher engagement" — a
specific, invented claim about a real-sounding but nonexistent person).

Rebuilt every section on real data:

- KPIs — Institutional GPA and Avg. Attendance are now real averages
  across every real student (getStudentGPA/getStudentAttendance,
  the same real functions Phase 24/25 already verified and used). Pass
  Rate is now genuinely computed from real AssessmentMark records
  against each assessment's real totalMarks, using a clearly-labeled
  40% passing threshold (no per-institution configurable threshold
  exists yet, so this is a stated default, not a hidden assumption).
  "Content Engagement" was removed, not faked differently — no
  content-engagement tracking exists anywhere in this system. Trend
  deltas (+0.12, -2.1%, etc.) were also removed — no historical GPA/
  attendance time-series exists to compute a real one, the same
  limitation hit repeatedly since Phase 18.
- Batch Performance Comparison — real per-batch GPA and attendance,
  averaged from real enrolled students. The "engagement" metric per
  batch was dropped for the same reason as above.
- AI Predictive Insights — made genuinely real, not removed. New
  backend endpoint POST /api/admin/data/analytics-insights
  (adminAnalyticsController.js) takes the real aggregate numbers the
  frontend already computed (risk counts, real batch performance, real
  subject performance) and asks Claude for 2-3 short, specific insights
  grounded only in those real numbers — same on-demand Anthropic
  integration pattern already proven in Faculty's AI Assistant and the
  student Career Insight endpoint (Phase 18). The prompt explicitly
  instructs no invented names or fabricated figures beyond what's given.
  This is a meaningfully different choice from every other "remove the
  fake AI/uptime/engagement section" fix in this project: here, a real
  version was achievable, so it was built instead of removed.
- Subject-wise Performance — real enrollment counts (via real
  batch/stream relationships), real average score and real pass rate
  computed from actual AssessmentMark data. "Engagement" and "Trend"
  columns removed — no real backing for either.
- Export — now a real CSV export of the real computed table.

## Verified
- node --check clean on every backend .js file in the repo, run
  fresh after the recovery (not assumed carried over from before the
  reset).
- Brace/paren balance check on the rewritten frontend file.
- Confirmed the restored working directory actually matched Phase 25's
  delivered state before building on top of it, rather than assuming the
  extraction succeeded.
- Removed TrendingUp/TrendingDown icon imports after the rewrite
  left them unused (trend deltas were removed as fabricated) — caught by
  the same "check every import is actually used" discipline applied
  throughout this project, not left as dead imports.
- Confirmed passRate (both institutional and per-subject) renders as
  "—" with an explanation rather than a misleading 0% when no real
  assessment marks exist yet — an empty state, not a false negative
  result.
