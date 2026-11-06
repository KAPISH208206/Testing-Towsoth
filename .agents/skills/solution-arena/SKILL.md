---
name: solution-arena
version: 1.0.0
description: >
  Competitive problem-solving for complex or critical tasks. Generates up to three
  candidate approaches, evaluates them against a rubric, and selects the best
  verified solution. Activate only for complex or critical tasks — not for simple
  or medium tasks.
activation: explicit
triggers:
  - new major application module
  - authentication or authorisation architecture change
  - complex third-party integration
  - large database schema change
  - major architectural refactoring
  - security-sensitive change
  - production database operation
---

# Skill: Solution Arena

## When to activate

**Only for complex or critical tasks:**
- New major application modules.
- Authentication or authorisation architecture changes.
- Complex third-party integrations.
- Large database schema changes.
- Major architectural refactoring.
- Security-sensitive changes.
- Production database operations.

**Do not activate for:**
- Bug fixes.
- CSS or styling changes.
- Documentation updates.
- Simple component changes.
- New API endpoints following established patterns.
- Form additions.

## Candidate Profiles

### Candidate A — Minimalist Gu
Prioritises:
- Maximum reuse of existing code.
- Minimum new files and abstractions.
- Fewest new dependencies.
- Simplest implementation that fully satisfies requirements.

### Candidate B — Architect Gu
Prioritises:
- Clean separation of concerns.
- Long-term maintainability.
- Scalability for anticipated growth.
- Explicit contracts between layers.

### Candidate C — Challenger Gu
Prioritises:
- Questioning assumptions made by A and B.
- Finding weaknesses in both approaches.
- Proposing an alternative that neither considered.
- Identifying the simplest path that A missed or the structural flaw in B.

## Process

### Phase 1: Plan comparison (always)

Generate concise implementation plans for each candidate (not full code).
Each plan must state:
- Approach summary (2–3 sentences).
- Files to create or modify.
- Key trade-offs.
- Estimated complexity.

Compare plans. If one is clearly superior, select it and proceed without building
the others. Document the rejection reasons.

### Phase 2: Implementation (only when plans differ meaningfully)

Build competing implementations only when:
- The architectural differences are significant enough to justify the cost.
- The correct approach cannot be determined from plans alone.

If building multiple implementations:
- Use isolated branches or worktrees.
- Never allow agents to overwrite the same working files simultaneously.

### Phase 3: Evaluation

Score each implementation against the rubric:

| Criterion | Points | Mandatory gate |
|-----------|--------|----------------|
| Functional correctness | 30 | Yes — failure disqualifies |
| Code simplicity | 20 | No |
| Maintainability | 15 | No |
| Security | 15 | Yes — critical vulnerability disqualifies |
| Performance | 10 | No |
| Test reliability | 10 | No |

**Penalise:**
- Duplicate code: −5 per instance.
- Unnecessary dependency: −5 per package.
- Excessive abstraction (unused extension points): −3 per instance.
- Unnecessary DB queries: −3 per instance.
- Missing error handling: −5 per case.
- Overengineering (complexity not justified by requirements): −10.

### Phase 4: Selection

Select the winner based on score, not agent confidence.
Document:
- Winner and score.
- Why each losing candidate was rejected (specific evidence).
- Any elements from losing candidates worth incorporating into the winner.

### Phase 5: Verification

Run the relevant tests. Confirm the winning implementation passes.
Do not claim success without evidence.

## Cost awareness

Each competing implementation consumes significant tokens and time.
The default should be to compare plans and select one without building all three.
Only build multiple implementations when the decision cannot be made from plans alone.
