# Phase 35 — Emergency Controls: The Most Dangerous Finding in This Entire Audit, Now Genuinely Real

Continues the SuperAdmin audit. This finding deserved more caution than
any other in this project, so this phase covers only this one page.

## Why this was worse than every other fake-data finding

Every other fake page in this audit misrepresented data. This one
misrepresented control. "ACTIVATE KILL SWITCH" and "FREEZE SYSTEM"
toggled nothing but local React state — no request ever reached the
backend. In an actual emergency (the exact scenario this page exists
for), a Super Admin could click "ACTIVATE KILL SWITCH," see the badge
flip to "ACTIVATED," and walk away believing the platform was locked
down — while it remained fully live, fully accessible, completely
unprotected. The "Restore From Backup" dropdown listed fake timestamps
implying a real backup system existed to restore from; it doesn't. This
is the one finding in this whole audit where the gap between what the
UI claimed and what was real could plausibly cause real harm during a
real incident, not just mislead someone reading a dashboard.

## Design approach, given the stakes

Two of the four original fake actions were genuinely buildable safely;
two were not, and were left honestly disabled rather than rushed:

- System Freeze (built for real): blocks create/update/delete
  requests platform-wide for every role except Super Admin; reads stay
  available. Lower-risk, reversible, a reasonable real feature to ship.
- Kill Switch (built for real): blocks every request — reads
  and writes — for every role except Super Admin. More drastic, so
  built with the same non-negotiable safeguard as Freeze: Super Admin
  is checked and exempted first, unconditionally, before either flag is
  even read. This was verified explicitly, not assumed: traced that
  login and token-refresh don't depend on protect() at all (refresh
  uses its own cookie-based mechanism, confirmed by reading
  authRoutes.js directly), so even a Super Admin with a fully expired
  session can always get back in and deactivate either control. A
  bug here would be far worse than the fake button it replaced — a
  real global lockout that couldn't be undone — so this got the most
  careful verification of anything in this entire multi-phase project.
- Force Restart and Restore From Backup (left honestly disabled):
  neither has any real backing to build on — no process-management
  integration, no backup system anywhere in this codebase. Rather than
  build something hasty in a safety-critical page, or continue showing
  fake controls, both buttons are now disabled with a clear explanation
  of why. This is the same "remove or honestly disable rather than fake
  it" principle used throughout this audit (Admin's SystemControl in
  Phase 24, Notify Parent in Phase 24's StudentPerformanceRisk fix), but
  a case where getting this specific judgment call right mattered more
  than almost anywhere else in the project.

## What changed

Backend:
- SystemSettings.js — new singleton model holding real
  isFrozen/isKilled state plus who set it, when, and why.
- utils/systemState.js — an in-memory mirror of that state, loaded
  once at server startup and kept in sync on every change, so the
  freeze/kill check running on every single authenticated request
  doesn't hit the database each time.
- middleware/authMiddleware.js — the actual enforcement, added inside
  protect() itself (the one place every already-protected route
  already passes through, so no existing route file needed editing).
  Super Admin's exemption is the first and only branch checked before
  either flag is read.
- systemControlController.js — GET /system/status (real state +
  a real MongoDB connection check, not the nine fake "Operational" rows
  the old page had for CDN/email/monitoring/etc. with no real health
  check behind any of them), POST /system/freeze, POST
  /system/kill-switch — both real actions, both audit-logged via the
  same recordAudit() used everywhere else in this project.
- server.js — loads real state once at boot, before the server starts
  accepting requests.

Frontend: EmergencyControls.tsx fully rewritten. Both real toggles
call the real endpoints and reflect real state (with a confirmation
prompt before activating the kill switch, given what it actually does
now). System Status shows only what's genuinely checked. Force
Restart/Restore From Backup are disabled with an honest explanation.
Recent Emergency Actions is real, reusing the already-real audit-log
endpoint (Phase 9), filtered to this page's own actions.

## Verified — this section more thoroughly than usual, given the stakes
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on the rewritten frontend file.
- Re-read the full final protect() middleware after the edit
  specifically to confirm the Super-Admin exemption is checked before
  either flag, inside the same function, with no code path that could
  skip it.
- Explicitly traced that /api/auth/login and /api/auth/refresh
  never pass through protect() (confirmed by reading authRoutes.js
  directly) — meaning even a fully logged-out or expired-session Super
  Admin can always authenticate fresh and reach the exemption, under
  every scenario including an active kill switch.
- Confirmed the existing try/catch structure in protect() still
  correctly wraps the new checks, so a database error while reading
  system state fails the same way any other protect() error already
  did, rather than introducing a new failure mode.
- Confirmed every icon used in the rewritten frontend file is actually
  referenced.
- Confirmed the real audit-log endpoint's actual query support (role/
  status filters only, no action-substring filter) before deciding to
  filter client-side for system.* actions rather than assuming a
  filter parameter that doesn't exist.

## Where the SuperAdmin audit stands
9 of 14 sections now confirmed real: Dashboard, Institutions, Users,
Security, Activity Log, Billing, Plans, Roles & Permissions, and now
Emergency Controls. Five standalone sections remain: AI Control Center,
Data & Compliance, Analytics & Intelligence, System Configuration,
Governance & Policies — each still needs the same individual severity
check the last three findings got, since at least one of these (AI
Control Center) could plausibly carry similar stakes to what this phase
just fixed.
