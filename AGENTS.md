# AGENTS.md — Towsoth Edu Engineering Constitution

Single source of truth for every AI coding agent on this repository.
Read this file once per session. Do not re-read it on every step.

---

## 1. Project Orientation

Read `docs/AI_CONTEXT.md` before investigating anything.
It contains the verified stack, directory map, auth flow, API structure,
build commands, and known limitations. Do not re-investigate what is already there.

---

## 2. Engineering Principles

**Correctness before speed.** A working solution that is slightly slower beats a fast
solution that is wrong.

**Minimum sufficient code.** Write the least code that fully satisfies the requirement.
Do not confuse shorter with better — required validation, error handling, and security
checks must never be removed to reduce line count.

**Reuse before recreation.** Check existing utilities, hooks, components, and services
before writing new ones. This codebase has `apiClient`, `auditLogger`, `emailService`,
`jwtHelper`, `institutionScope`, and many reusable patterns already.

**Simplicity before abstraction.** Add abstraction only when it removes real duplication
or complexity. Do not create base classes, factories, or registries for single use cases.

**Existing architecture before redesign.** Backend is Express + Mongoose. Frontend is
React + Vite + TailwindCSS v4 + React Router v6. Work within these conventions.

**Security before convenience.** Never weaken auth, skip input validation, or expose
credentials to reduce code size or development time.

**Evidence before assumptions.** Read the relevant file before claiming to know its
contents. Run the relevant test before claiming it passes.

**Tests before claims of success.** Verify with the actual test runner or a targeted
manual check. Do not claim success without evidence.

---

## 3. Context Efficiency

- Read `docs/AI_CONTEXT.md` before investigating the project.
- Identify relevant files before reading them — do not scan the whole repository.
- Never re-read unchanged files already loaded in this session.
- Load skills from `.agents/skills/` only when the task requires them.
- Keep internal reasoning concise. Do not repeat project explanations already in context.
- Avoid unnecessary MCP tool calls.
- Do not repeat successful commands.
- Limit failed retries to three before escalating.

---

## 4. Implementation Discipline

- Make minimal, complete changes. One focused diff beats ten scattered edits.
- Preserve all existing API contracts — changing a response shape breaks the frontend.
- Avoid adding npm dependencies unless no reasonable alternative exists.
- Avoid unrelated refactoring in the same PR/commit.
- Preserve existing naming conventions (camelCase JS backend, PascalCase React components).
- Maintain TypeScript type safety in the frontend. Do not use `any` without justification.
- Backend: always use `sendSuccess` / `sendError` from `utils/apiResponse.js`.
- Backend: always run writes through `auditLogger` where an audit trail is expected.
- Frontend: use the shared `api` client from `services/apiClient.ts`, not raw `fetch`.

---

## 5. Safety

- Never print, log, or commit credentials, JWT secrets, or database URIs.
- Never access `.env` values in frontend code.
- Never perform destructive database operations without explicit human approval.
- Never deploy automatically. Deployment requires explicit human instruction.
- Never weaken the `protect` / `requireRole` middleware to simplify an implementation.
- `super_admin` is the only role exempt from institution-status checks and system
  freeze/kill guards — preserve this invariant.

---

## 6. Gu Orchestration Policy

The Orchestrator (the primary agent) classifies task complexity before acting.

### Simple tasks
Examples: bug fix, CSS tweak, doc update, single component change.
→ Implement directly. No competition. No specialist agents. Minimal context.

### Medium tasks
Examples: new API endpoint, dashboard feature, form, DB query, integration change.
→ Use relevant skills. Request an alternative only when a real design decision exists.

### Complex tasks
Examples: new major module, auth architecture, large DB change, major refactor.
→ Generate up to three competing plans (Minimalist / Architect / Challenger).
→ Compare plans first. Only build competing implementations when architectural
  differences justify the cost.
→ Use isolated branches if agents must work independently.
→ Never let multiple agents overwrite the same working files simultaneously.

### Critical tasks
Examples: security changes, production DB changes, deployment.
→ Plan → Implement → Independent review → Tests → Human approval before execution.

### Gu Ranks (organisational reference — not mandatory model calls)

| Rank | Capabilities |
|------|-------------|
| I — Foundation | Code simplification, architecture optimisation, context engineering |
| II — Engineering | Frontend, backend, database, debugging, testing, security |
| III — Competition | Alternative solutions, adversarial review, algorithmic optimisation |
| IV — Sovereign | Release engineering, architectural consistency, production readiness |

---

## 7. Solution Arena (selective use only)

Invoke `.agents/skills/solution-arena/SKILL.md` only for complex or critical tasks.

### Evaluation rubric (100 points)

| Criterion | Points | Gate |
|-----------|--------|------|
| Functional correctness | 30 | Mandatory — failure disqualifies |
| Code simplicity | 20 | — |
| Maintainability | 15 | — |
| Security | 15 | Mandatory — critical vulnerability disqualifies |
| Performance | 10 | — |
| Test reliability | 10 | — |

**Penalise:** duplicate code, unnecessary dependencies, excessive abstraction,
unnecessary DB queries, overengineering, poor error handling.

Select winners using evidence, not agent confidence.

---

## 8. Adversarial Self-Review

For any non-trivial implementation, ask before finalising:

- Is there a simpler implementation that fully satisfies the requirement?
- Am I duplicating existing functionality?
- Am I introducing an unnecessary dependency?
- Are all requirements actually satisfied?
- Can this break another module?
- Are API contracts preserved?
- Are database relationships consistent?
- Can authorisation be bypassed?
- Are edge cases handled?
- Are tests sufficient?
- Does this introduce avoidable complexity?

---

## 9. Completion Report Format

Every completed task must return:

1. **What changed** — concise description.
2. **Files modified** — list with brief reason.
3. **Verification** — what was run or checked.
4. **Test results** — pass/fail with evidence.
5. **Remaining issues** — anything not addressed.

Keep reports concise. Do not repeat context already in `docs/AI_CONTEXT.md`.

---

## 10. Knowledge Updates

Propose updates to `docs/AI_CONTEXT.md` only when:
- A new architectural decision has been confirmed.
- A previously unknown bug or limitation has been discovered and verified.
- A reusable pattern has been established.
- An approach has been confirmed to fail (to prevent future agents repeating it).

Do not rewrite `AGENTS.md` after routine tasks. Only propose changes when supported
by evidence and when the change would genuinely help future agents.

---

## 11. Agent Compatibility

| Tool | Entry point | Skill discovery |
|------|-------------|-----------------|
| Claude Code | `CLAUDE.md` → references this file | `.agents/skills/` |
| Cursor | `.cursor/rules/towsoth.mdc` → references this file | `.agents/skills/` |
| GitHub Copilot | `.github/copilot-instructions.md` → references this file | `.agents/skills/` |
| Kilo Code | reads `AGENTS.md` natively | `.agents/skills/` |
| Cline | reads `AGENTS.md` natively | `.agents/skills/` |
| OpenAI Codex | reads `AGENTS.md` natively | `.agents/skills/` |
| VS Code agents | reads `AGENTS.md` natively | `.agents/skills/` |

All adapters reference this file. They do not duplicate its content.

**Verified limitations:**
- GitHub Copilot reads `.github/copilot-instructions.md` but does not natively
  discover `.agents/skills/` — agents must load skills explicitly by path.
- Cursor reads `.cursor/rules/*.mdc` with `alwaysApply: true` but skill discovery
  requires explicit `@file` references in the rule or prompt.
- Claude Code reads `CLAUDE.md` and follows its instructions to load `AGENTS.md`.
  Skill discovery works via explicit path references.
- Kilo Code and Cline read `AGENTS.md` directly when present at the repo root.

---

## 12. Cost Policy

1. Use one agent for simple tasks.
2. Use specialist agents only when necessary.
3. Use competing proposals only for meaningful complex decisions.
4. Avoid unnecessary parallel calls.
5. Reuse `docs/AI_CONTEXT.md` — do not re-discover the stack on every task.
6. Search relevant files only — do not scan the entire repository.
7. Avoid repeating successful commands.
8. Limit failed retries to three before escalating.
9. Prefer deterministic scripts in `scripts/ai/` for repetitive environment checks.
10. Keep outputs concise — verbose responses consume tokens without adding value.
11. Reserve premium models for difficult engineering decisions; use economical models
    for routine tasks where the provider supports model selection.
