---
name: debugging-performance
version: 1.0.0
description: >
  Root-cause analysis, log investigation, frontend/backend integration debugging,
  performance bottleneck identification, memory and network efficiency, algorithmic
  optimisation, and regression investigation. Activate when diagnosing a bug,
  error, or performance problem.
activation: explicit
triggers:
  - reported bug needs root-cause analysis
  - API call failing or returning unexpected data
  - frontend component not rendering correctly
  - performance problem identified
  - regression appeared after a recent change
---

# Skill: Debugging & Performance

## When to activate

- A reported bug needs root-cause analysis.
- An API call is failing or returning unexpected data.
- A frontend component is not rendering correctly.
- A performance problem has been identified (slow query, large bundle, memory leak).
- A regression has appeared after a recent change.

## Debugging process

### 1. Reproduce before fixing

Do not guess the cause. Identify the exact conditions that trigger the problem:
- What is the input?
- What is the expected output?
- What is the actual output?
- Is it consistent or intermittent?

### 2. Narrow the scope

Start at the boundary where the failure is observed, then trace inward:

**API error (4xx/5xx):**
1. Check the backend terminal for the error log.
2. Check the request in the browser Network tab (status, request body, response body).
3. Identify which middleware or controller threw the error.
4. Read that specific file — do not scan the whole backend.

**Frontend rendering issue:**
1. Check the browser console for errors.
2. Check the component's props and state at the point of failure.
3. Check the API response shape against what the component expects.
4. Check for missing null guards on optional data.

**Auth failure:**
1. Check if the token is present in the Authorization header.
2. Check if the token is expired (401 with "Access token expired").
3. Check if the role matches the required role (403).
4. Check if the institution is suspended (403 with institution message).
5. Check if `mustChangePassword` is blocking the request (403 with code).

### 3. Read the relevant code

Read only the files implicated by the narrowing step. Do not read the entire
controller file if only one function is suspect.

### 4. Form a hypothesis

State the specific cause before making any change. Example:
> "The `institutionId` filter is missing from the `findStudents` query, so it
> returns students from all institutions."

### 5. Fix minimally

Make the smallest change that fixes the root cause. Do not refactor surrounding
code unless it is directly causing the bug.

### 6. Verify

Run the specific test or reproduce the original scenario to confirm the fix.
Do not claim the bug is fixed without evidence.

## Performance

### Backend

**Slow queries:**
- Check if the query filter fields are indexed (see `database-security` skill).
- Check if `.lean()` is used for read-only queries.
- Check if `.select()` limits returned fields.
- Check if `.limit()` is applied to list queries.
- Check for N+1 patterns (a query inside a loop) — use `.populate()` or aggregate.

**Memory:**
- Check for unbounded in-memory collections (arrays that grow without limit).
- Check for missing `await` on async operations (silent failures, not memory leaks,
  but can cause unexpected behaviour).

**Rate limiting:**
- The global limiter allows 3000 req/15 min per IP.
- Login and refresh have stricter limiters in `middleware/rateLimits.js`.
- If a legitimate use case hits the limit, increase the env var `API_RATE_LIMIT`,
  do not remove the limiter.

### Frontend

**Bundle size:**
- Check `vite.config.ts` manual chunks — large libraries are already split.
- Use `npm run build` and check chunk sizes in the output.
- Lazy-load new role apps (already done in `src/App.tsx`).
- Do not import entire icon libraries — import named icons only.

**Render performance:**
- Check for missing `key` props on lists.
- Check for expensive computations in render — move to `useMemo`.
- Check for functions recreated on every render — move to `useCallback`.
- Check for unnecessary re-renders caused by context value changes.

**Network:**
- Check for duplicate API calls (same endpoint called multiple times on mount).
- Use TanStack Query caching — do not bypass it with manual `useEffect` fetches
  when a query hook already exists.

## Regression investigation

When a change causes a regression:
1. Identify the commit or change that introduced it.
2. Read the diff — what changed?
3. Trace the impact of that change on the failing behaviour.
4. Fix the regression without reverting the original change (unless the original
   change was itself incorrect).
