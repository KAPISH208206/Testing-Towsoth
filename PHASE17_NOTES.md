# Phase 17 — SuperAdmin Dashboard: Fully Real (Correction to Phase 9)

Found while sweeping sidebars/headers for the hardcoded-array pattern that
kept turning up in Phases 15/16 — checked the actual SuperAdmin Dashboard
component directly rather than trusting Phase 9's earlier "5 sections are
real" assessment. It was wrong about this one.

## The correction

Phase 9 classified SuperAdmin's Dashboard as one of five genuinely
real sections, based on the backend endpoint (GET /api/super-admin/
dashboard) being real. That part was true. What Phase 9 didn't verify —
because Phase 9's focus was the Security/Active-Sessions rebuild, not a
full re-audit of every "confirmed real" section — is whether the
frontend component actually calls that endpoint. It didn't. Grepped for
any dashboard-stats fetch anywhere in the SuperAdmin frontend before
starting this fix: zero hits. components/Dashboard.tsx (the actual,
live, routed component — confirmed via sectionComponents.ts) was built
entirely on hardcoded constants: fake KPIs ("AI Usage Load: 72%," "System
Health: 99.8%"), a fake 6-month growth chart, a fake feature-usage bar
chart, fake alerts, and an entirely fabricated "System Uptime" panel
(99.8%/99.9%/99.7% and a specific fake incident date). None of it came
from anywhere real. This is a correction to an earlier phase's finding,
stated plainly rather than left unflagged.

## What changed

Backend — extended getDashboardStats with two genuinely-computed
fields it didn't have before (no fabrication in either):
- institutionGrowth — cumulative institution count by month, last 6
  months, computed from each real Institution.createdAt timestamp.
- featureAdoption — % of institutions with each of the six platform
  features (Phase 12's attendance/ai-scoring/etc.) actually enabled,
  computed from real featuresEnabled arrays. This is meaningfully
  different from — and more honest than — the old "feature usage %,"
  which implied usage telemetry that doesn't exist anywhere in this
  app. "Adoption" (is it turned on) is something the data can actually
  answer; "usage" (is it being used, how often) isn't.

Frontend — full rewrite of Dashboard.tsx:
- Real loading/error states (the old version couldn't fail — it was
  static; the real one has an actual network call to handle).
- KPI cards replaced: "AI Usage Load" and "System Health" (no real
  backing anywhere — same category as Phase 13's System Logs finding,
  no infra-monitoring pipeline exists in this app) swapped for "Total
  Faculty" and "Suspended Institutions" — both real, both meaningful,
  both already computed by the backend.
- Institution Growth chart — now real, from the new backend field.
- "Live Alerts" -> "Recent Activity" — now the real AuditLog entries
  the backend was already fetching for this exact endpoint and
  returning (recentActivity) but the frontend never rendered. Same
  status-based color-coding pattern as Phases 13/14 (success/warning/
  error -> blue/amber/red), now backed by the real status field instead
  of a fake type field that only existed in mock data.
- "Feature Usage Distribution" -> "Feature Adoption" — now real, with a
  label change to match what the data actually represents (adoption,
  not usage/telemetry).
- "System Uptime" — removed, not faked differently. No real uptime-
  monitoring exists to back it, and unlike Feature Usage (where a
  genuinely real adjacent metric — adoption — existed to substitute),
  there's no honest equivalent to substitute here. Replaced the panel
  with "User Breakdown" (Students/Faculty/Admins, with real percentages)
  — real data that was already in the API response and not used
  anywhere in the old KPI cards or charts.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on the rewritten frontend file.
- Confirmed via grep that no SuperAdmin frontend file called
  /dashboard before this fix — the gap was total, not partial.
- Confirmed the recentActivity field's shape matches what
  AuditLog.find() actually returns (raw Mongoose docs — _id, not
  id; this endpoint was never passed through the toId() helper used
  elsewhere in the same controller) rather than assuming it matched the
  shaped /audit-logs endpoint's response format from Phase 13.
- Confirmed Institution has timestamps: true (so createdAt is real
  and queryable) before writing the growth-chart aggregation.

## Found, not fixed this phase (noted)
- This same "confirmed real in Phase 9, actually still fake" pattern is
  now a demonstrated risk — worth a full re-verification pass across the
  other four sections Phase 9 marked real (Institutions, Users, Plans,
  Audit Logs) to make sure none of those have the same
  backend-real-but-frontend-never-calls-it gap. Not done this phase; a
  natural next check given this correction.
