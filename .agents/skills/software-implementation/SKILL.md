---
name: software-implementation
version: 1.0.0
description: >
  Implement frontend and backend features following Towsoth conventions.
  Covers API endpoints, React components, hooks, database queries, and integrations.
  Activate when writing or modifying application code.
activation: explicit
triggers:
  - implementing a new API endpoint
  - building or modifying a React component, page, or hook
  - writing database queries or Mongoose operations
  - integrating with an external service
  - any application code write task
---

# Skill: Software Implementation

## When to activate

- Implementing a new API endpoint or modifying an existing one.
- Building or modifying a React component, page, or hook.
- Writing database queries or Mongoose operations.
- Integrating with an external service (email, Cloudinary, Anthropic).

## Pre-implementation checklist

Before writing a single line:
1. Read `docs/AI_CONTEXT.md` — know the conventions.
2. Check if the functionality already exists (search controllers, utils, hooks).
3. Identify the exact files to modify — prefer modifying over creating.
4. Confirm the API contract (request shape, response shape, status codes).

## Backend implementation

### New endpoint pattern

```js
// routes/adminWriteRoutes.js — add route
router.post('/resource', protect, requireAdmin, createResource);

// controllers/adminWriteController.js — add handler
exports.createResource = async (req, res, next) => {
  try {
    // 1. Validate input (use express-validator or manual checks)
    // 2. Check for conflicts (duplicate names, missing references)
    // 3. Scope to institution: req.user.institutionId
    // 4. Write to DB
    // 5. Audit log if required
    // 6. Return sendSuccess(res, data, message, 201)
  } catch (err) {
    next(err);
  }
};
```

### Conventions
- Always use `sendSuccess` / `sendError` from `utils/apiResponse.js`.
- Always scope queries to `institutionId` for admin/student endpoints.
- Always use `next(err)` for unexpected errors — never `res.status(500)` directly.
- Use `auditLogger` for super-admin actions that modify platform state.
- Use `utils/emailService.js` for all email — never raw nodemailer calls.
- Validate with `express-validator` chains in `validators/` or inline for simple cases.
- Return 400 for validation errors, 409 for conflicts, 404 for not found, 403 for
  permission errors, 401 for auth errors.

### Model conventions
- All models include `institutionId` ref for institution-scoped data.
- Use `.lean()` for read-only queries (faster, plain objects).
- Use `.select('-password')` when returning user documents.

## Frontend implementation

### New API call pattern

```ts
// Use the shared api client — never raw fetch
import { api } from '@/services/apiClient'; // or '../../services/apiClient'

const data = await api.post<ResponseType>('/admin/resource', payload);
```

### Component conventions
- Functional components with TypeScript props interface.
- Use `sonner` for toasts: `toast.success()`, `toast.error()`.
- Use `useSession()` from `src/auth/SessionContext.tsx` for auth state.
- TailwindCSS v4 utility classes with hex design tokens (match existing patterns).
- Error states: show inline message, keep modal/form open on validation errors.
- Loading states: disable submit button, show spinner or loading text.

### State management
- Local state for UI-only concerns (modal open, form values).
- TanStack Query for server state (use existing `queryClient`).
- Session state via `SessionContext` — do not duplicate auth state.

## Integration checklist

After implementation:
- [ ] Does the endpoint return the shape the frontend expects?
- [ ] Are all required fields validated on the backend?
- [ ] Are error responses handled gracefully in the UI?
- [ ] Is the institution scope applied correctly?
- [ ] Are audit logs written where expected?
- [ ] Does the feature work when the institution is suspended?
- [ ] Are there any new npm dependencies? (justify if yes)
