# Phase 22 — Community: Real Strategy Posts

Third of the four Community/Challenges/Peer Insights pieces. Strategy
Posts needed one real design decision before it could be built —
what "verified" should honestly mean, since nobody in this system was
ever going to manually fact-check a student's claimed exam-score jump.

## The design decision

Rather than either (a) leaving "verified" unimplemented, or (b) building
a whole moderation/approval workflow (a bigger, separate scope — Admin or
Faculty would need a new review queue, which doesn't exist and wasn't
asked for), chose a third option: compute "verified" live from real data
the system already has. A post is marked verified if the author has a
real Subject matching the post's declared subject with a current
trend: "rising". This isn't authority verification of the exact number
claimed ("+48 marks") — it's an honest, real signal that the post's
subject matter aligns with the author's actual current improving
performance. Labeled accordingly in the UI (a tooltip reading "Matches
this student's current real performance trend," not an implication that
a human checked the claim).

Preserved the existing "Anonymous Student" design already present in the
mock UI — real authorId is tracked server-side (enabling a real
"delete my own post" action) but never exposed in API responses; the
frontend always shows "Anonymous Student."

## What changed

Backend — new StrategyPost model, controller, route file:
- GET /api/student/strategy-posts — real list, institution-scoped.
  verified computed live (not stored, so it stays accurate as the
  author's real performance changes over time). readTime is genuinely
  computed from real body word count (~200 words/minute), not authored —
  same principle as everything else built this session, a number that's
  actually derived rather than guessed.
- POST /api/student/strategy-posts — real posting (title, full body,
  self-reported improvement claim, topics, subject).
- GET /api/student/strategy-posts/:id — real detail view with the full
  body (the list endpoint deliberately omits it to keep list payloads
  small).
- DELETE /api/student/strategy-posts/:id — author-only, enforced
  server-side by comparing the real authorId, not trusted from the
  client.

Frontend:
- services/strategyPostService.ts — new, calls all four endpoints.
- CommunityPage.tsx — the hardcoded 3-entry array is gone. Added a real
  "Share Your Strategy" form (title, body, result, subject, tags). "Read
  Strategy" (previously a dead button) now opens a real detail modal with
  the full write-up. A real delete button appears only on the viewer's
  own posts. Corrected the section description from "Curated, structured
  learning posts" — misleading, since nothing here is editorially curated
  — to "Peer-submitted strategy write-ups," matching what's actually
  built.

Challenges and Peer Insights remain the two still-deferred pieces.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on the touched frontend file.
- Confirmed the delete endpoint checks authorId server-side rather than
  trusting an isMine flag from the request — that flag is
  computed-and-returned for display purposes only, never read back as
  authorization.
- Grepped for every remaining CommunityStrategyPost (old mock type) and
  the old "Curated, structured" copy after the edit — zero left.
- Confirmed the verified-badge tooltip text doesn't overstate what was
  actually checked (says "matches current trend," not "verified by
  faculty" or similar) — consistent with the honesty standard applied to
  every real/fake distinction across this whole project.

## Still deferred (Challenges, Peer Insights)
- Challenges needs an authoring workflow decision (who creates a
  challenge — admin, faculty, auto-generated from weak topics?) and will
  only produce meaningful participant/percentile data once real students
  have actually used it — a network-effects limitation of any brand-new
  feature, not something to work around by faking numbers.
- Peer Insights remains the hardest to make honestly real: genuine
  peer-cluster statistics need a real, sizeable population of comparable
  students. Better deferred than shipped with real-but-statistically-
  meaningless numbers from a small dataset.
