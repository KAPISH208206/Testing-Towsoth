# Phase 21 — Community: Real Study Circles

Second of the four Community/Challenges/Peer Insights pieces flagged in
Phase 18/20. Study Circles was next most tractable — real group creation
and membership don't need the moderation/authoring decisions that
Strategy Posts and Challenges still do.

## Design decisions made (reasonable defaults, not blocking on them)

- Any student can create a circle (matches the existing peer-driven
  pattern from Doubts — no admin/faculty gatekeeping needed).
- Institution-scoped (real peers, same as Doubts).
- One active circle per student at a time — this matches what the
  existing UI already implied ("You have 1 active circle. Leave it to
  join another") but a real "leave" action never existed to back that
  claim. Built one.
- Capacity default of 15 members per circle.

## What changed

Backend — two new models, one controller, one route file:
- StudyCircle — name/exam/subject/phase, institution-scoped,
  denormalized memberCount/lastActivityAt kept in sync on join/leave.
- CircleMembership — one document per student, enforced by a unique
  index on studentId alone (not studentId+circleId) — a student
  simply cannot have a second membership while one exists, which is a
  cleaner enforcement of "one circle at a time" than a status flag would
  be.
- GET /api/student/circles — real list. Two fields replace what were
  previously fabricated:
  - currentFocus — genuinely derived from the circle's actual current
    members' real weak-topic data (Subject.weakClusters, matched
    against the circle's subject name). Changes as real membership and
    real performance change — not authored copy.
  - activeMembersThisWeek replaces the old "avg study hours" fabrication
    (no per-day study-duration tracking exists anywhere in this app,
    same finding as Phase 18/19's dailyStudyHours fix) with something
    honestly computable: how many of the circle's real members have real
    activity (topic progress, task completion, or a test taken) in the
    last 7 days.
- POST /api/student/circles — create.
- POST /api/student/circles/:id/join — real capacity check, real
  one-circle-at-a-time enforcement (returns a clear 409 pointing at the
  existing circle rather than a generic failure).
- POST /api/student/circles/:id/leave — new; this action was promised
  in the UI's own copy ("Leave it to join another") but had no button
  anywhere before this phase.

Frontend:
- services/circleService.ts — new, calls all four endpoints.
- CommunityPage.tsx — hardcoded 3-entry studyCircles array replaced
  with a real fetch. Added a real "Start a New Circle" form (name, exam,
  subject, phase). The join button now calls the real endpoint with a
  loading state; the "Active Circle" badge is now a real, working leave
  button instead of a static label with no action behind it.

Strategy Posts on the same page remains untouched — still needs a real
moderation/verification decision before it can be built the same way
(see Phase 18/20 notes for why).

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on the touched frontend file.
- Confirmed the CircleMembership unique-index approach actually
  enforces one-circle-at-a-time at the database level (a duplicate-key
  error, caught and translated to a clear message), not just in
  application logic that could be bypassed by a race condition.
- Grepped for every remaining avgStudyHours/lastActive (old field
  names) and CommunityStudyCircle (old type) reference after the
  edit — zero left.
- Traced the currentFocus computation's data source back to Subject
  (Phase 8's real mastery-tracking collection) rather than inventing a
  new one, keeping this consistent with the rest of the app's real data
  model.

## Still deferred (Strategy Posts, Challenges, Peer Insights)
Same reasoning as Phase 18/20 — each needs a real product decision
(moderation model, authoring workflow, or a real population size to be
statistically meaningful) before building makes sense.
