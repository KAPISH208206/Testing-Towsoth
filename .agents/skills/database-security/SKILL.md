---
name: database-security
version: 1.0.0
description: >
  Safe database operations, schema inspection, query optimisation, migrations,
  indexing, data integrity, authentication, authorisation, input validation,
  secret management, and production safety. Activate for any task touching
  database schema, queries, auth logic, or sensitive data handling.
activation: explicit
triggers:
  - adding or modifying Mongoose models or schemas
  - writing queries that filter, aggregate, or join collections
  - adding or modifying authentication or authorisation logic
  - handling user input that reaches the database
  - managing secrets, tokens, or credentials
  - any operation on production data
---

# Skill: Database & Security

## When to activate

- Adding or modifying Mongoose models or schemas.
- Writing queries that filter, aggregate, or join collections.
- Adding or modifying authentication or authorisation logic.
- Handling user input that reaches the database.
- Managing secrets, tokens, or credentials.
- Any operation on production data.

## Database

### Schema inspection

Before modifying a model:
1. Read the existing model file in `backend/models/`.
2. Identify all indexes (explicit and implicit via `unique: true`).
3. Identify all references (`ref:`) and their cascade implications.
4. Check `backend/utils/cascade.js` for existing cascade delete logic.
5. Check if `institutionId` is present — it must be for all institution-scoped data.

### Query conventions

- Always scope queries to `institutionId` for admin/student data.
- Use `.lean()` for read-only queries.
- Use `.select()` to return only required fields — never return passwords.
- Use `.limit()` on list queries — never return unbounded collections.
- Prefer indexed fields in `find()` filters.
- Avoid `$where` and JavaScript expressions in queries (injection risk).
- Use `$set` in updates — never replace entire documents unless intentional.

### Indexing

Add indexes for:
- Fields used in frequent `find()` filters (e.g. `institutionId`, `email`, `rollNo`).
- Fields used in sort operations.
- Compound indexes when queries filter on multiple fields together.

Do not add indexes speculatively — only when a query pattern justifies it.

### Migrations

Towsoth has no migration framework. Schema changes must be:
1. Backward compatible where possible (add optional fields, not remove required ones).
2. Documented in `docs/AI_CONTEXT.md` under Architectural Decisions.
3. Tested against the existing data shape before deployment.

For destructive changes (rename field, change type, remove field):
- Require explicit human approval.
- Write a one-time migration script in `backend/utils/` — never inline in server.js.
- Test on a copy of production data before running on production.

### Data integrity

- Use Mongoose validators for required fields, enums, and format constraints.
- Use unique indexes for fields that must be unique within a scope.
- Use `pre('save')` hooks sparingly — prefer explicit validation in controllers.
- Never trust client-provided `institutionId` — always use `req.user.institutionId`.

## Authentication & Authorisation

### JWT conventions

- Access tokens: short-lived (see `jwtHelper.js`), sent in `Authorization: Bearer`.
- Refresh tokens: long-lived, stored in httpOnly cookie, stored in `UnifiedRefreshToken`
  model, invalidated on logout and force-logout.
- Never store access tokens in localStorage.
- Never return the refresh token in a JSON response body.
- Token payload: `{ id, role, iatMs }` — do not add sensitive data to the payload.

### Middleware chain

Every protected route must use: `protect` then `requireRole(...)`.
- `protect` validates the token, loads the user, checks institution status,
  checks `mustChangePassword`, checks system freeze/kill state.
- `requireRole` checks the role claim against the allowed roles.
- Never bypass `protect` for convenience.
- Never add role logic inside controllers — use `requireRole` middleware.

### Input validation

- Validate all user input before it reaches the database.
- Use `express-validator` chains in `validators/` for complex forms.
- For simple cases, validate inline in the controller with early returns.
- Sanitise string inputs — `sanitize.js` middleware runs globally.
- Never use user input directly in a Mongoose query operator position.
  (The `query parser: simple` setting in server.js prevents `?field[$ne]=x` attacks,
  but do not rely on this alone — validate and sanitise explicitly.)

## Secret Management

- All secrets in `.env` (never committed — `.gitignore` excludes `.env`).
- Use `.env.example` as the safe template.
- Never log secrets, tokens, or passwords — not even in dev mode.
- Never include secrets in error messages returned to clients.
- Rotate JWT secrets if they are ever exposed.
- Use `bcryptjs` for password hashing — never store plaintext passwords.

## Production Safety

- Never run `deleteMany({})` without a scoped filter and human approval.
- Never drop a collection or database without human approval.
- Never modify production schema without a tested migration plan.
- Never give agents unrestricted production database access.
- Use `NODE_ENV=test` + `MONGO_TEST_URI` for all automated tests (isolated DB).
- The backend refuses to start in test mode without an isolated test database.

## Security checklist for new endpoints

- [ ] Protected by `protect` middleware.
- [ ] Role-guarded by `requireRole`.
- [ ] Input validated and sanitised.
- [ ] Institution-scoped (if applicable).
- [ ] No sensitive data in response (passwords, tokens, internal IDs unnecessarily).
- [ ] Rate-limited (global limiter applies; add stricter limiter if needed).
- [ ] Errors handled without leaking stack traces to clients.
