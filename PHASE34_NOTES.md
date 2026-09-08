# Phase 34 — Plans and Roles & Permissions: Both Fully Real

Continues Phase 33's SuperAdmin audit. Fixes the two module-based
sections confirmed fake at the end of that phase.

## Fix #1: Plans — real data existed, the module just didn't use it

Unlike Billing (no backend at all) or Roles (below), Plans had a
genuinely well-built real backend the whole time: the real Plan model
(name, tier, price, userLimit, storageLimit, features: [],
status) and real createPlan/updatePlan actions already existed in
AppContext.tsx, already fetching real data via GET /plans. The
Plans module simply never called any of it — usePlansFeatures.ts
sourced everything from a local plansService.ts with fabricated plans,
an invented category system, and a fake feature-matrix.

Checked something specific before rebuilding the feature-toggle UI: how
many features are actually enforced anywhere in this backend. Grepped
for requireFeature( and found exactly two — "attendance" and
"ai-scoring", both checked against a real institution's
featuresEnabled list (Phase 12). The real Plan.features array is a
free-form string list with no inherent connection to what's actually
gated — a SuperAdmin could type anything into it. Rather than either
faking enforcement for every listed feature or hiding this nuance,
labeled it honestly: features matching the two real, enforced IDs show a
lock icon and are described as "actively enforced"; every other listed
feature is marked as tracked but not currently gated by anything real.

Rebuilt: real plans list with real create (createPlan), real feature
editing (add/remove strings, saved via updatePlan), real price/user-
limit/storage-limit display. Deleted plansService.ts (the fake
data source) and simplified types.ts — once a fix makes fake content
unreachable, deleting it (not just leaving it unused) avoids a future
edit accidentally reconnecting it.

## Fix #2: Roles & Permissions — the fake matrix implied a system that doesn't exist

More severe than Plans: the old page was an elaborate, fully interactive
read/write/execute permission grid across 4 roles x ~15 permissions,
implying a SuperAdmin could toggle exactly what an Institution Admin (or
any role) is allowed to do. No such system exists anywhere in this
backend — real authorization is fixed, hardcoded middleware
(requireStudent/requireFaculty/requireAdmin/requireRole(...)),
not a database-configurable matrix. Toggling any checkbox on the old
page would have silently done nothing — the same class of "actively
misleading" severity as Billing's fake named-university invoices and
Admin's old SystemControl encryption/backup claims (Phase 24).

Replaced entirely with an honest page: the four real roles this app
actually has (student/faculty/admin/super_admin, confirmed against the
exact role-label strings the real /users endpoint returns), each with
a real description of what that role's actual code allows — not an
editable matrix — plus a real user count per role, computed from the
same real platform-wide users list the Users section already uses.
Ends with an explicit statement that per-role permission editing isn't
built yet, matching the same honest framing used for Admin's
SystemControl role section (Phase 24) rather than a vague "coming soon."

## Verified
- node --check clean on every backend .js file (unaffected this
  phase — both fixes are pure frontend rewiring against already-real
  AppContext data; no backend changes were needed for either).
- Brace/paren balance check on all six touched/rewritten frontend files.
- Confirmed the real backend's exact role-label strings
  ("student", "faculty", "admin", "super_admin") by reading
  superAdminController.js's normalise() calls directly, rather than
  guessing at a plausible format (e.g., "Institution Admin" as an id,
  which the old fake data used and would have silently matched zero
  real users).
- Confirmed via fresh grep exactly which feature IDs are actually
  enforced (requireFeature("attendance"),
  requireFeature("ai-scoring")) before writing the Plans page's
  enforced/reference-only distinction, rather than assuming every listed
  feature string carries the same real weight.
- Confirmed no other file in the codebase still imported the deleted
  plansService.ts/rolesService.ts or their associated fake types
  before removing them.
- Confirmed the section registry (sectionComponents.ts) needed no
  changes — both sections' barrel-file wiring into components/
  PlansFeatures.tsx / components/RolesPermissions.tsx was already
  correct; only the real implementations underneath needed fixing.

## Where the SuperAdmin audit stands
Real: Dashboard, Institutions, Users, Security, Activity Log, Billing
(Phase 33), Plans, Roles & Permissions (this phase) — 8 of 14 confirmed
real. Six standalone components/*.tsx sections remain confirmed-fake-
but-individually-unassessed: AI Control Center, Data & Compliance,
Analytics & Intelligence, System Configuration, Governance & Policies,
Emergency Controls.
