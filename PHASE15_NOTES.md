# Phase 15 — Student Header: Real Notifications + Real Identity

Continuing the static-to-dynamic sweep. Checked Faculty/Student dashboards
for the same "local state pretending to be real activity" pattern found
in Phase 14 — Faculty and Student dashboards themselves were clean. But
checking notifications specifically (a real backend system: Notification
model, notify()/notifyMany() used from adminWriteController.js,
facultyController.js, messageController.js, a full /api/notifications
CRUD) turned up an inconsistency: Faculty's header bell was already fully
real; Student's was not, and had a second, unrelated bug sitting right
next to it.

## Finding 1: Notification bell — real on Faculty, fake on Student

FacultyLayout.tsx already does this properly: fetches real notifications
and unread count from FacultyDataContext (itself calling
GET /api/notifications), renders a real dropdown, real mark-as-read/
mark-all-read.

Student's Header.tsx bell was pure decoration: a hardcoded permanent red
dot (unreadCount wasn't a concept — the dot just always rendered) and no
onClick handler at all — clicking it did nothing, ever, regardless of
whether the student actually had notifications. Backend confirmed to
already generate real ones for students (e.g. notify() calls in
messageController.js), just never surfaced anywhere.

Rebuilt to match Faculty's real pattern exactly: fetches
GET /api/notifications on mount, real unread-count badge (only shows
when actually > 0), real dropdown with read/unread styling, real
mark-as-read (optimistic update, actual PUT /notifications/:id/read
call) and mark-all-read.

## Finding 2: hardcoded name in the header — not the logged-in student

While fixing the bell, found Header.tsx displaying "Arjun Sharma" and
"JEE Advanced 2026" as static text — not derived from the actual logged-
in user at all. Every student, regardless of who they actually were, saw
someone else's name and target in their own header. useSession() (the
shared auth context every one of the four role apps uses) was already
imported in this exact file for logout — the real session.name and
session.targetRank were sitting one property access away and simply
weren't used. Fixed, including the profile initials avatar (was a
hardcoded "AS", now computed from the real name).

## Verified
- Brace/paren balance check on the touched file.
- Confirmed AuthSession (src/auth/auth.ts) actually has name: string
  and targetRank?: string before wiring them — not assumed.
- Confirmed api (the unprefixed, non-role-scoped client) is the correct
  one to use for /notifications — matches how Faculty's
  FacultyDataContext.tsx calls the exact same endpoint, since
  /api/notifications isn't nested under /api/student/ or /api/faculty/.
- Click-outside-to-close behavior for the new notifications dropdown
  follows the exact same useRef/useEffect pattern already used for
  the two adjacent dropdowns (profile menu, progress unlocks) in the same
  file, rather than inventing a new pattern.

## Found, not fixed this phase (noted)
- components/pages/LeaderboardPage.tsx (and the EnhancedLeaderboard/
  ProfessionalLeaderboard components it renders) contain hardcoded fake
  leaderboard entries — but traced the actual route in App.tsx and
  confirmed it points to a different file,
  features/leaderboard/LeaderboardPage.tsx (the real, backend-connected
  one from Phase 10's audit). The fake version is orphaned, unreachable
  dead code, not a live bug — no real student ever sees it. Worth deleting
  as housekeeping, not urgent.
- Header search (the magnifying-glass icon, separate from the bell) is
  still the same genuinely-unbuilt feature flagged back in Phase 6 — no
  change here, still needs its own scoping as a new feature rather than a
  quick fix.
