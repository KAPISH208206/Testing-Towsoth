---
name: architecture-planning
version: 1.0.0
description: >
  Analyse repository structure, discover architecture, plan technical changes,
  evaluate design alternatives, and assess impact before implementation.
  Activate for tasks requiring structural understanding, dependency analysis,
  or multi-file design decisions.
activation: explicit
triggers:
  - new module or feature spanning multiple layers
  - dependency analysis required
  - multi-file design decision
  - impact assessment before implementation
  - evaluating extend-vs-create tradeoff
---

# Skill: Architecture Planning

## When to activate

- Before implementing a new module, feature, or integration.
- When a task touches multiple layers (route + controller + model + frontend).
- When evaluating whether to extend existing code or create new abstractions.
- When assessing the impact of a change on other modules.

## Process

### 1. Orient (read docs/AI_CONTEXT.md first)

Do not re-investigate what is already documented. Use the context file as the
starting point. Only read additional files when the context file is insufficient.

### 2. Identify relevant files

Before reading files, list the ones likely to be relevant:
- Which models are involved?
- Which routes and controllers?
- Which frontend components or hooks?
- Which utilities (auth, email, audit, scope)?

Read only those files. Do not scan the entire repository.

### 3. Discover architecture

Answer these questions from the files you read:
- What does the existing code already do that overlaps with this task?
- What conventions does the existing code follow?
- What dependencies already exist that can be reused?
- What would break if this change were made naively?

### 4. Evaluate simplicity

For every proposed design, ask:
- Can this be done by extending an existing file rather than creating a new one?
- Does this require a new dependency, or can existing utilities handle it?
- Is the abstraction level appropriate, or is it over-engineered for the use case?
- What is the minimum number of files that need to change?

### 5. Design alternatives

For medium/complex tasks, consider at least two approaches:
- **Minimal**: fewest files, fewest new abstractions, maximum reuse.
- **Structured**: cleaner separation, better for long-term maintainability.

Document the trade-offs. Recommend one. Justify the recommendation with evidence
from the codebase, not general principles.

### 6. Impact analysis

Before finalising the plan:
- List every file that will change.
- Identify any API contracts that must be preserved.
- Identify any database schema changes and their migration implications.
- Identify any frontend components that depend on changed API responses.
- Flag any security implications.

### 7. Output

Produce a concise plan:
- What will change and why.
- Files to modify (not create unless necessary).
- Files to create (only if no existing file is appropriate).
- Risks and mitigations.
- Estimated complexity (simple / medium / complex).

Do not write implementation code in this skill. Hand off to `software-implementation`.
