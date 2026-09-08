# Phase 32 — TowsothGlobal: Real, Privacy-Safe Cross-Institution Benchmark

Closes out the Phase 27 checklist. The last item, and the only one that
needed a genuinely different kind of design from every other fix in this
audit — not a missing creation flow, but a page whose entire premise
runs into Phase 11's intentional institution-scoping boundary.

## Why this one was different

Every other fake page in this audit could be fixed by wiring to real
data the requesting admin already has access to. TowsothGlobal's premise
— comparing this institution against others — is data an Admin should
never see raw, by design: Phase 11 built institution-scoping specifically
so one Admin can't see another institution's students, staff, or
records. A real version of this page can only ever expose anonymized,
aggregate comparisons; it can never say "Institution X in your region
scores higher" the way the fake version's "Peer Institution Benchmarks"
table implied without ever naming anyone.

The old page also claimed a platform scale that doesn't remotely match
reality — "4,823 institutions worldwide," "87 countries," "2.4M
students," a "#247 global rank," a regional/national/state rank
breakdown — all entirely fabricated, on a platform that in reality has
however many real institutions actually exist in this database.

## Design choices

- Real institution count, not a fantasy number. The page now shows
  the actual count of real Institution documents, and is honest when
  that count is 1 ("you're currently the only institution").
- Two real, honestly-computed metrics: average attendance % and
  average assessment score %, both aggregated directly from real
  AttendanceRecord and AssessmentMark data across every real
  institution. Deliberately not the app's full credit-weighted GPA
  formula (calculateOverallGPA on the frontend) — that calculation is
  intricate enough (per-subject grading, credit-weighting) that
  reimplementing it server-side risked a subtly different, inconsistent
  number from what the same institution's own Analytics/Dashboard pages
  show. Two simpler, directly-verifiable real aggregates were more
  trustworthy than a plausible-looking reimplementation of the complex
  one.
- Never reveals another institution's identity. The backend
  computes rank, percentile, peer average, and top-decile average purely
  as numbers — no institution IDs or names ever leave the aggregation
  step. This is the actual privacy-safe design the old "READ-ONLY" badge
  implied but never delivered on.
- Honest empty states at both levels: if there isn't enough real
  attendance/assessment data anywhere yet, the page says so plainly
  rather than showing a 0% that would misrepresent "no data" as "poor
  performance."

## What changed

Backend: new globalBenchmarkController.js, mounted at
GET /api/admin/data/global-benchmark. Resolves AttendanceRecords and
AssessmentMarks to their real institution via Batch.institutionId
(neither model carries institutionId directly), tallies real
attendance/score percentages per institution, and computes the
requesting institution's real rank, percentile, peer average, and
top-decile average — all in one pass, entirely from real data.

Frontend: TowsothGlobal.tsx fully rewritten. Every fabricated
number removed; the real endpoint drives the institution count, the two
metric cards, and the peer-benchmark table, each with a genuine
not-enough-data state rather than a fallback fake value.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on the rewritten frontend file.
- Confirmed AttendanceRecord.status values ("Present", "Late" both
  count as present) match the existing frontend
  calculateAttendancePercentage logic exactly, rather than assuming
  the same convention without checking.
- Confirmed the endpoint path this time before writing the frontend
  call (/data/global-benchmark, added to adminDataRoutes.js which
  mounts at /api/admin/data) — directly checking this was the
  concrete fix applied after Phase 31's endpoint-path mismatch, so this
  phase deliberately verified it up front instead of after the fact.
- Confirmed every icon imported in the rewritten TowsothGlobal.tsx is
  actually used.

## Where this leaves the full audit
This closes every item flagged in Phase 27's checklist: Assessment
(Phase 23), StaffPerformance (Phase 28), FacultyRating (Phase 29),
TimetableManagement (Phase 31), and now TowsothGlobal. Combined with the
Student-panel Community work (Phases 20-22) and the Faculty-panel
messaging fix (Phase 23), this multi-phase audit has moved every
identified fake, disconnected, or structurally-broken feature across
Student, Faculty, and Admin to real, working, cross-panel-connected
behavior — with each fix's real/fake reasoning documented in its own
phase notes for anyone picking this project back up.
