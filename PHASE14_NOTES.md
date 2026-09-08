# Phase 14 — Admin Dashboard: Real Activity Feed (More Linking)

Continuing the static-to-dynamic + linking work from Phase 13, found while
re-checking the Admin Dashboard specifically.

## The finding

useDashboardData.ts was already genuinely mostly real (real students/
faculty/batches/attendance stats from useData() — this was never fake).
But its "Recent Activity" widget was sourced from state.auditLog — a
field on AdminModeEngine, a local, client-side-only state store that
tracks UI preference changes (switching dashboard modes, resetting widget
visibility) on that one browser. It was never connected to anything an
admin, faculty member, or student actually did. An admin creating a
student, archiving a batch, assigning a faculty member — none of it ever
showed up on their own dashboard's activity feed, because that feed only
ever watched local UI toggles.

Real backend infrastructure for exactly this already existed — the same
AuditLog collection Phase 13 wired into SuperAdmin's Activity Log, and
Phase 11/12 have been writing real entries into via recordAudit for
every create/update/delete across the whole project so far.

## What changed

Backend:
- AuditLog extended with institutionId (was platform-wide only, correct
  for SuperAdmin's view but with no way to scope it per-admin).
  recordAudit now stamps it from the requester automatically.
- New endpoint: GET /api/admin/data/recent-activity — same institution-
  scoping (institutionFilter) as every other admin-data endpoint fixed
  in Phase 11, so an admin sees their own institution's real activity,
  not the whole platform's.

Frontend:
- DataContext.tsx — fetches and exposes recentActivity, same pattern
  as every other real collection already wired in.
- useDashboardData.ts — the activity feed now maps real AuditLog
  entries (action, resource, user, role, status, real timestamp) instead
  of local UI-toggle history. Filter options changed from the old
  UI-toggle categories ("Manual"/"Auto Detected"/"System Reset") to real
  actor roles ("Admin"/"Faculty"/"Student") — matches what the data can
  now actually distinguish. Removed the now-fully-dead
  useAdminModeEngine() import from this hook — state.auditLog was the
  only field it used from that context, and nothing else in the file
  referenced state at all once that was gone.

An admin's dashboard now shows real, live activity: their own creates,
updates, and deletes, plus faculty and student actions within their
institution — not a local record of which UI toggles they'd clicked.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on every touched frontend file.
- Traced the filter wiring end to end: confirmed
  useDashboardViewModel.ts's item.category === selectedFilter check is
  generic and correctly matches the new role-based filter values against
  the new role-based category field with no changes needed there — the
  two were designed to line up.
- Grepped for any other consumer of the old local state.auditLog field
  before removing its import here — none in this file; AdminModeEngine
  itself and its other consumers (e.g. showHelpBanners,
  isDashboardWidgetVisible) are untouched, this only removed the one
  now-dead usage.
