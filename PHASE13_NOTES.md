# Phase 13 — Static-to-Dynamic + More Cross-Panel Linking

Direct response to "static features ko dynamic banao... linking bhi
karna hai." Picked two concrete static-data pieces with real backing data
already available, and one of them is itself a linking improvement (a
single real view of activity across all four panels).

## 1. SuperAdmin "System Logs" -> real "Activity Log" (linking improvement)

SystemLogs.tsx was 12 hardcoded entries, entirely fake — fabricated
infrastructure events ("Database connection pool reaching 85% capacity",
"Disk usage on primary storage node at 78%"). This app has no real
logging/observability pipeline behind that kind of data, so faking more
of it would have meant showing SuperAdmin monitoring data that doesn't
reflect anything real happening on the platform.

But AuditLog — confirmed real back in Phase 9, and already recording
real actions from every panel (Phase 11/12's fixes all call
recordAudit, same as student.self_joined, subject.created,
session.terminated, etc.) — has this exact comment already in the model
file: "Surfaced in the Super Admin > System Logs section." It was
always meant to power this page. Never wired.

Rebuilt the page around the real data instead of the fake infra-metrics
model:
- Backend: getAuditLogs now also returns role (student/faculty/admin/
  super_admin/system) per entry, not just the actor's name — needed for
  the page's role-filter tabs.
- Frontend: full rewrite. Role tabs (All/Student/Faculty/Admin/Super
  Admin/System) replace the old category tabs (database/api/security/
  performance). Status coloring (success/warning/error) replaces the old
  fabricated "level" field — same visual language, now backed by real
  AuditLog.status. Real search, real auto-refresh (polls every 10s when
  enabled), real CSV export (client-side, same pattern as Phase 10's
  StudentManagement export). The stats cards at the top are computed from
  the actually-fetched logs, not fabricated numbers.
- Removed "Clear Logs" — an audit trail that can be wiped by the person
  it's auditing defeats its own purpose; doesn't belong on a real audit
  log regardless of how it looked in the mock version.
- Removed "View in Context" / "Create Issue" from the detail modal — no
  real destination for either exists (no per-action deep-link view, no
  issue-tracker integration). Kept "Copy to Clipboard," made it real
  (navigator.clipboard.writeText).
- Nav label updated from "System Logs" to "Activity Log" to match what
  the page actually shows now.

This is now a genuine cross-panel linking view: a SuperAdmin can see, in
one real-time feed, actual actions taken by Admins, Faculty, and Students
across every institution (or filtered to one role) — logins, creates,
deletes, session terminations, feature toggles, everything Phase 11/12
already wired into recordAudit.

## 2. Student Subjects page "student data" strip -> real backend computation

mySubjectsStudentData (recentAccuracy / studyStreak / weakTopicsCount /
upcomingTests / completedToday) was hardcoded static numbers. Built a new
real endpoint, GET /api/student/subjects/summary, computing every field
from data that already exists and is already real:
- recentAccuracy — average score of the student's last 10 real
  TestResult entries.
- weakTopicsCount — WeakTopic.countDocuments({studentId,
  isResolved: false}) — the same collection Phase 8's Subjects Mastery
  fix and the faculty/content-recommendation endpoints already read from.
- upcomingTests — count of real Task entries of type "test", not yet
  completed, due today or later — same logic getUpcomingTests already
  uses elsewhere, applied consistently here.
- completedToday — real Task documents with status "completed" and
  a real completedAt timestamp from today.
- studyStreak — genuinely computed, not estimated: builds the set of
  distinct calendar days with any real activity (a completed task, a test
  taken, or topic progress touched — pulling completedAt/takenAt/
  updatedAt across Task/TestResult/StudentTopicProgress over the
  last 60 days), then counts consecutive days backward from today. A day
  with no activity yet doesn't break an existing streak — today isn't
  over, that's not a gap.

Traced this all the way to its real downstream consumer:
AIGuidancePanel.tsx already reads exactly these five fields to generate
its "personalized" guidance messages ("You have N topics with low
accuracy," "Your recent accuracy is X%...") — and its recommendation
source, getAIGuidanceRecommendations, turned out to already be real too
(/subjects/ai-recommendations, confirmed via the file's own comment:
"All functions now call real API"). So this single fix completes an
entire previously-partially-fake chain: real activity data -> real summary
stats -> real AI guidance panel, with nothing fabricated left in the
middle.

mySubjectsLearningTabs was checked and deliberately left alone — it's
fixed UI tab labels ("Learn," "Practice," "Revise"...), not user data.
There's nothing to make dynamic there; it's navigation structure, not a
static-data problem.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on every touched frontend file.
- Confirmed the new /subjects/summary route sits before the /:id
  catch-all in student_subjectRoutes.js (same ordering discipline as
  every prior student-route addition).
- Traced the full real-data chain for both fixes back to their actual
  frontend consumers rather than stopping at "the endpoint returns real
  data" — confirmed AIGuidancePanel.tsx genuinely reads the new fields,
  and confirmed SystemLogs.tsx's role-filter tabs match the newly-added
  role field in the audit-log response shape exactly.
