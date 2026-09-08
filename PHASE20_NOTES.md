# Phase 20 — Community: Real Doubts Q&A (first of three deferred pieces)

Starts on the Community/Challenges/Peer Insights work flagged as deferred
in Phase 18 — picked Doubts Q&A first as the most tractable of the three
sub-features on the Community page, buildable end-to-end without needing
further product decisions (unlike Study Circles' membership model or
Strategy Posts' verification workflow, both still open questions).

## What changed

Backend — two new models, one new controller, one new route file:
- Doubt — a student's question, scoped to their institution (real peer
  relevance — a "community" of the whole platform isn't what a student
  asking a question about their own coursework wants).
- DoubtAnswer — real answers, tracked by author and role.
- GET /api/student/doubts — real list, institution-scoped (same
  institutionFilter helper as every admin endpoint since Phase 11).
  similarDoubts is a genuine (if simple) real count of other open
  doubts in the same subject — not the "AI will suggest similar doubts"
  claim the old UI copy made, which had nothing behind it.
- POST /api/student/doubts — ask a new doubt.
- GET /api/student/doubts/:id — a doubt plus its real answers.
- POST /api/student/doubts/:id/answers — post a real answer; marks the
  doubt answered and increments its real answer count.

Frontend:
- services/doubtService.ts — new, calls all four endpoints.
- CommunityPage.tsx — the "Recent Doubts" section (previously a
  3-entry hardcoded array with no working buttons) is now real: real fetch
  on load, a real "Ask Doubt" form (subject + question, posts for real),
  real "View Answers" (expands to show real answers, with a real input to
  post a new one). hasPostedDoubtToday was a useState(false) that
  never actually changed — now computed for real from whether the
  logged-in student (session.userId) has a doubt in today's real list.
  Also corrected the section description from "AI-assisted doubt
  resolution" to what's actually built (peer-only, same-subject grouping,
  no AI involved) — the old copy claimed a capability the code never had.

Study Circles and Strategy Posts on the same page are untouched this
phase — still static, and still correctly deferred (see below).

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on the touched frontend file.
- Confirmed session.userId exists on AuthSession before using it for
  the real hasPostedDoubtToday check.
- Grepped for leftover CommunityDoubt/recentDoubts references after
  the edit — none; the now-unused type import was removed in the same
  pass that added the real one.
- Simplified two dead-code branches in the new controller
  (req.userRole === "super_admin" bypass checks that can never
  trigger, since these routes are requireStudent-only) rather than
  leaving unreachable branches in shipped code.

## Still deferred (Study Circles, Strategy Posts, Challenges, Peer Insights)

Each needs real product decisions before building, same reasoning as
Phase 18's original scoping:
- Study Circles — real group creation/membership is buildable now
  (and could genuinely use real WeakTopic/Subject data for "current
  focus"), but needs a decision on discovery/joining rules (open to
  anyone in the batch? Capacity limits? Who can create one?).
- Strategy Posts — needs a moderation/verification model (who marks
  a post "verified" — an admin? faculty? peer upvotes past a threshold?)
  before the "verified" badge can mean anything real.
- Challenges — needs an authoring workflow (who creates a challenge —
  admin, faculty, auto-generated from weak topics?) and will only produce
  meaningful percentile rankings once real students have actually
  participated — a real network-effects limitation of any brand-new
  feature, not a design gap on this end.
- Peer Insights — the hardest of the four to make honestly real
  right now: "peer median" statistics need a real, sizeable population of
  comparable students to mean anything. With a small dataset, real
  computed peer stats would be statistically degenerate — better to
  defer than ship real-but-meaningless numbers.
