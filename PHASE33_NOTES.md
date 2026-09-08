# Phase 33 — SuperAdmin Audit Begins: Billing Fixed (Most Severe Finding) + Full Checkpoint

Response to a direct request to verify SuperAdmin is fully working,
dynamic, and integrated. This is the first systematic per-section audit
of SuperAdmin since Phase 9 (which found 5/14 real) and Phase 17 (which
found Phase 9's own "Dashboard is real" claim was wrong and fixed it).
That history is the reason this phase re-verified everything from
scratch by checking actual API-call usage in every section's real
consuming file, rather than trusting any earlier claim — which
immediately paid off: Plans, claimed real back in Phase 9, is fake now.

## Architecture note

SuperAdmin has 14 registered sections. Six (Institutions, Plans, Roles,
Users, Security, Billing) are thin barrel files pointing to substantial
modules/<name>/ implementations (container -> hook -> service, similar
shape to Admin's page -> hook -> DataContext pattern). The other eight
live directly in components/. A shared AppContext.tsx (useApp()) is the
real data hub for institutions/users/plans/audit-logs, analogous to
Admin's DataContext.tsx.

## Corrected real/fake count (verified fresh, not inherited from Phase 9)

Real: Dashboard, Institutions, Users, Security, Activity Log (Logs).

Fake, found this phase:
- Billing — fixed this phase (see below), the most severe finding.
- Plans — regressed or was never actually real despite Phase 9's
  claim; not yet fixed.
- Roles & Permissions — fake user counts by role
  (faculty: 18432, student: 89342); not yet fixed.
- AI Control Center, Data & Compliance, Analytics &
  Intelligence, System Configuration, Governance & Policies,
  Emergency Controls — six standalone components/*.tsx files,
  none import the real API client at all (zero mentions, not a
  multi-line-chain miss — checked precisely after an initial pass gave a
  false negative on Dashboard, see below). Ranging from 268 to 595 lines
  each; not yet assessed in individual detail, only confirmed fake.

## Fixed: Billing — the most severe finding, not just in SuperAdmin, but in this entire audit

Worse than any other fake-data finding across Student, Faculty, and
Admin: the fake invoice list named real, identifiable universities
— Stanford, Harvard, MIT, UC Berkeley, Yale — as paying customers with
specific dollar amounts and payment statuses ("paid," "overdue"). This
isn't just an internal metric that's wrong; it's a fabricated claim
about real third-party institutions' business relationship with this
platform.

Checked the backend first: there is no payment/billing system anywhere
in this codebase — no Invoice model, no payment gateway integration,
nothing. MRR, ARR, invoices, and revenue-over-time genuinely cannot be
computed, because nothing tracks them. What can be shown honestly: the
real Institution.plan field, which every real institution already has.

Rebuilt around that:
- useBilling.ts now reads real institutions from useApp() and
  computes real plan distribution (how many real institutions are on
  each plan tier) — nothing fabricated.
- BillingView.tsx rewritten to show real institution count and real
  plan distribution, with an explicit, honest note that revenue/
  invoicing/payment processing aren't built yet — rather than silently
  omitting the topic or continuing to imply it works.
- Deleted billingService.ts (the file containing the fake named-
  university invoices) entirely, and simplified types.ts to match —
  once a fix makes a file's fake content unreachable, leaving it sitting
  in the repo is a mild but avoidable risk (a future edit could easily
  reconnect it "to restore the feature" without realizing what's in it).

## Verified
- Corrected an initial false negative: a first-pass grep for
  superAdminApi\. (requiring the dot on the same line) reported
  Dashboard.tsx as having zero real API calls, when it's actually real —
  the call is written as a multi-line method chain
  (superAdminApi\n  .get(...)). Re-swept with a looser pattern
  (superAdminApi alone) before concluding any section was fake, which
  is what correctly surfaced Plans/Roles as genuinely fake rather than
  another false negative.
- Confirmed zero payment/billing backend exists via direct grep for
  Invoice/payment/billing models, rather than assuming from the
  frontend's fakeness alone.
- Confirmed Institution.plan is a real, already-fetched field (both
  backend model and frontend Institution type) before building
  useBilling.ts around it.
- Confirmed billingService.ts and the old Invoice/RevenueDataPoint/
  BillingStats types were unreferenced anywhere else in the codebase
  before deleting/simplifying them.
- Brace/paren balance check on all four touched/rewritten files.

## Next
Plans and Roles are the two remaining module-based sections with
confirmed fake data (both smaller, more contained fixes, closer in
shape to the Admin panel's typical rewiring work). The six standalone
components are individually unassessed beyond "confirmed fake" — each
needs the same per-page severity check Billing just got before deciding
whether to rebuild around real data (like Analytics) or honestly remove
ungrounded claims (like SystemControl's security-policy section back in
Admin), given some of these names (AI Control Center, Emergency
Controls) suggest they may carry the same "actively misleading" severity
Billing did.
