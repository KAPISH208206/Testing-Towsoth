---
name: code-simplification
version: 1.0.0
description: >
  Detect and remove unnecessary complexity: duplicate code, redundant abstractions,
  unused dependencies, and over-engineered patterns. Activate when reviewing
  existing code for quality, or when an implementation feels more complex than
  the problem warrants.
activation: explicit
triggers:
  - implementation complete and needs quality pass
  - duplicate code detected
  - unnecessary abstraction identified
  - explicit simplification or refactoring request
  - implementation uses more files or abstractions than the problem requires
---

# Skill: Code Simplification

## When to activate

- A new implementation is complete and needs a quality pass.
- Existing code is being modified and surrounding complexity is noticed.
- A task explicitly requests simplification or refactoring.
- An implementation uses more files, classes, or abstractions than the problem requires.

## What to look for

### Duplicate code
- Same logic in multiple controllers → extract to a shared utility.
- Same API call pattern in multiple components → extract to a shared hook or service.
- Same validation logic repeated → move to a validator file.

### Unnecessary abstraction
- A base class or factory with only one implementation.
- A wrapper function that does nothing but call another function.
- A context provider that holds state that could live in the component.
- A custom hook that wraps a single `useState` call.

### Unnecessary dependencies
- A utility library imported for one function that could be written in 3 lines.
- A package that duplicates something already in the project.
- A dev dependency used in production code.

### Complexity reduction
- A chain of `.then().then().then()` that could be `async/await`.
- A deeply nested conditional that could be an early return.
- A `switch` statement over a string that could be an object lookup.
- A `useEffect` with a complex dependency array that could be a derived value.

### Readability
- Variable names that require a comment to understand.
- A function that does three unrelated things.
- A component that is 400 lines and could be split into 3 focused components.

## Hard limits — never simplify these away

- Input validation (backend and frontend).
- Authentication and authorisation checks (`protect`, `requireRole`).
- Error handling (`try/catch`, `next(err)`, error boundaries).
- Institution scoping (`institutionId` filters).
- Audit logging for super-admin actions.
- Security headers and CORS configuration.
- Rate limiting middleware.

## Process

1. Identify the specific complexity to address.
2. Confirm the simplified version is functionally equivalent.
3. Make the change in one focused edit.
4. Run the relevant tests to confirm no regression.
5. Do not simplify unrelated code in the same change.

## Output

Report:
- What was simplified and why.
- Lines removed / files eliminated.
- Confirmation that required checks are preserved.
- Test results.
