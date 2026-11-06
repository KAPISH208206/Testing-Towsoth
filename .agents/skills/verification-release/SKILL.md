---
name: verification-release
version: 1.0.0
description: >
  Unit testing, integration testing, targeted regression tests, build verification,
  deployment validation, security checks, release readiness, and rollback
  considerations. Activate before claiming a task is complete, or when preparing
  a release.
activation: explicit
triggers:
  - before reporting a task as complete
  - running tests after a change
  - preparing a production build
  - assessing release readiness
  - planning a rollback strategy
---

# Skill: Verification & Release

## When to activate

- Before reporting a task as complete.
- When running tests after a change.
- When preparing a production build.
- When assessing release readiness.
- When planning a rollback strategy for a risky change.

## Verification levels

### Level 1 — Targeted (always required)

Run the test or check most directly related to the change:
- Modified a controller? Test that specific endpoint.
- Modified a component? Verify it renders correctly with expected props.
- Modified a model? Verify the schema change doesn't break existing queries.

Do not skip Level 1. Do not claim success without it.

### Level 2 — Integration (for medium/complex changes)

Test the full flow end-to-end:
- Auth → API call → DB write → API response → UI update.
- Confirm institution scoping is correct.
- Confirm audit logs are written where expected.
- Confirm error cases return the correct status codes and messages.

### Level 3 — Regression (for changes with broad impact)

Run the full E2E test suite:
```bash
cd backend
NODE_ENV=test MONGO_TEST_URI=<test-db-uri> npm run test:e2e
```

Run only when the change touches shared middleware, auth, or core utilities.
Do not run the full suite for isolated feature changes — it wastes time and tokens.

## Build verification

```bash
# TypeScript check (frontend)
cd frontend && npm run typecheck

# Production build
cd frontend && npm run build
```

Run typecheck before every frontend PR. Run the production build when:
- A new dependency was added.
- A lazy-loaded chunk was modified.
- The build configuration was changed.

## Security checks

Before releasing any change:
- [ ] No secrets in committed files (`git diff --staged` check).
- [ ] No `console.log` of sensitive data in backend code.
- [ ] All new endpoints protected by `protect` + `requireRole`.
- [ ] All new inputs validated and sanitised.
- [ ] No new `any` types in TypeScript without justification.
- [ ] CORS configuration unchanged (no new wildcard origins).
- [ ] Rate limiting still in place.

## Release readiness checklist

- [ ] All targeted tests pass.
- [ ] TypeScript compiles without errors.
- [ ] Production build succeeds.
- [ ] No new console errors in the browser.
- [ ] API contracts preserved (no breaking response shape changes).
- [ ] Database changes are backward compatible or have a migration plan.
- [ ] Environment variables documented in `.env.example` if new ones were added.
- [ ] `docs/AI_CONTEXT.md` updated if architectural decisions changed.

## Deployment

**Never deploy automatically.**

Deployment requires explicit human instruction. The deployment targets are:
- Frontend: Vercel (configured via `frontend/vercel.json` and `frontend/public/vercel.json`).
- Backend: Render (inferred from configuration).

Before deployment:
1. Confirm the production build passes locally.
2. Confirm all environment variables are set in the deployment platform.
3. Confirm database migrations (if any) are ready to run.
4. Have a rollback plan: what is the previous working commit?

## Rollback considerations

For any risky change, document before deploying:
- What is the rollback commit?
- Are there database changes that cannot be automatically reversed?
- Will a rollback break any in-flight user sessions?
- Is a data migration needed to roll back safely?

If a rollback would cause data loss or session disruption, require explicit human
approval before proceeding with the original deployment.
