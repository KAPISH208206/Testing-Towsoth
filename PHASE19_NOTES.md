# Phase 19 — Career Assessment: Bug Fix + Made Fully Real

Executes the two items Phase 18 recommended and left for next, same
session.

## 1. Fixed the aptitude-scoring bug

CareerAssessmentSystem.tsx's scoring compared
answers['apt1'] === 'C' (a letter grade) against what's actually
stored — the real selected option text ('60 km/h', '42', 'Angry',
confirmed against the same answers[id] === option check the UI itself
uses for highlighting the selected choice). A letter can never match
option text, so the aptitude portion of every student's assessment score
silently computed as 0 regardless of whether they answered correctly.
Fixed by comparing against each question's actual correct-answer text
(train speed = 60 km/h; series 2,6,12,20,30 follows n(n+1), next is 42;
"Angry" is the odd one out among positive-emotion words) — same intended
correct answers as before, just compared against what the code actually
stores.

## 2. Made the rest of the assessment real

While fixing the bug, found the same page also had two hardcoded
module-level constants directly feeding the recommendation-scoring
formula: mockScoreAnalysis (physics/chemistry/maths "strength,"
performance, consistency — one of its own comments admits "would come
from actual test results") and mockDisciplineData (study consistency,
goal completion, punctuality, etc.). Every student's career-match scores
were partly computed from these two identical, fabricated objects, no
matter who they were or how they'd actually performed.

Extended Phase 18's GET /api/student/career/fit endpoint (already
being built out this session) with two more real, computed fields:
- scoreAnalysis — physics/chemistry/maths strength from real
  Subject.mastery, overall performance from real recent TestResult
  scores, and improvingSubjectsPct (share of the student's subjects
  with trend: "rising") — genuinely computed, not fabricated.
- disciplineSignals — taskCompletionRate (real, from the Task
  collection) and testParticipation (real, from actual TestResult
  count). Deliberately not padded out to match the old mock's six
  fields — "punctuality," "regularPractice," and "revisionFrequency"
  have no real tracking anywhere in this app, and repeating the same one
  or two real numbers under three more fabricated-sounding labels would
  still be dishonest, just spread thinner. Two real signals beat six
  numbers where four are guesses.

Frontend: CareerAssessmentSystem.tsx now fetches this on mount and
uses the real values throughout the recommendation-scoring formula
(disciplineScore simplified to average the two real discipline
signals instead of six fields, four of which no longer exist). Removed
the now-unused DisciplineData/ScoreAnalysis type imports along with
the mock constants that were their only consumers.

## Verified
- node --check clean on every backend .js file in the repo.
- Brace/paren balance check on both touched frontend files.
- Grepped for every remaining mockScoreAnalysis/mockDisciplineData
  reference after the edit — zero left.
- Confirmed the aptitude fix's correct answers by actually working each
  question (120km/2h=60km/h; n(n+1) series -> 42; "Angry" is the
  non-positive-emotion outlier) rather than guessing at the original
  author's intent from the letter grades alone.
- Confirmed the assessment still functions correctly with zero real data
  (a brand-new student with no Subject/Task/TestResult history) — the
  real-data fetch fails gracefully to neutral zero defaults, and the
  assessment's own quiz-answer-driven scoring (interest questions,
  aptitude, behavior metrics) still works entirely from what the student
  answers in the moment, since those were never fake to begin with.
