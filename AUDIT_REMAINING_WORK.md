> **Superseded:** this is an old checkpoint. See [AUDIT_REPORT.md](AUDIT_REPORT.md) for the current, verified state, and [GENERALIZATION_PROGRESS.md](GENERALIZATION_PROGRESS.md) for the institution-templates work in progress (what's done, what's left, and where to start).

# Towsoth Edu — Remaining Work Audit
**Generated:** Checkpoint after test-submission + My Subjects completion (v25)
**Purpose:** Single source of truth for what's done vs. missing.

---

## ✅ CONFIRMED PRESENT IN v25 (do not redo)

### Backend
- Full v10 baseline + student API-prefix fix + all backend security/scalability fixes
- Faculty module — complete (Message/Notification models, faculty controller, messaging)
- Content Management — complete (CRUD + Cloudinary upload)

### Frontend
- All 4 apps (admin/student/superadmin/faculty) building cleanly
- **Test submission persistence — complete**: TestWindowPage.tsx + TestsPage.tsx wire real submitTestResult, results survive refresh, real weak-topic detection triggers. Fake "AI Intelligence Panel" replaced with real derived data (readiness from actual accuracy, real weak concepts from most recent test). Fixed selectedTest type bug (number vs string).
- **Real "My Subjects" list — complete**: MySubjectsCourse type real (dropped fake code/instructor), getRealSubjects/getMySubjectsCourses wired to real /api/student/subjects, deterministic pattern hashing (not random), MySubjectsWorkspace shows real subject name + mastery %.
- CSS isolation confirmed: student=17, admin=13, superadmin=10, faculty=13
- Route-matching audits passed: 37/37 student calls, 42/42 admin calls, 13/13 faculty calls

---

## ❌ STILL MISSING

### Backend
1. Real per-topic tracking (Topic.js, StudentTopicProgress.js models + endpoints) — MEDIUM
2. Student Joining Link feature (JoiningLink.js, joiningLinkController.js, publicRoutes.js) — MEDIUM, confirmed genuinely absent
3. Spaced-repetition off-by-one bug (plannerController.js) — LOW-MEDIUM
4. Analytics day-mapping fragility, fake activity-hours split (analyticsController.js) — LOW-MEDIUM
5. Fake AI-recommendation priority (contentController.js, student-facing, different file from contentManagementController.js) — LOW

### Frontend
1. Real per-topic tracking UI (topicService.ts, TopicSelectionPage.tsx, SubjectNavigationWrapper.tsx real progress calls) — MEDIUM
2. Joining Link frontend (AddStudentWithJoiningLink.tsx, JoiningLinkDisplay.tsx, JoinPage.tsx, /join/:token route) — MEDIUM
3. FacultyManagement admin wiring — AssignSubjectModal.tsx new, wire dead onRowClick stub, remove fake pagination bar — MEDIUM
4. Small TypeScript cleanliness fixes (unused imports, type-safety assertions) — LOW, needs fresh audit on this baseline

### Never built (always pending)
- Student Community/Social pages
- Video player notes/discussion persistence
- Superadmin error display
- AdminModeEngine/AdminIntelligenceContext redundancy cleanup
- Weak-topics/Revision UI — deferred by user choice

---

## PRIORITY ORDER
1. Real per-topic tracking (backend + frontend together)
2. Joining Link (backend + frontend together)
3. FacultyManagement wiring + AssignSubjectModal
4. Small TS cleanliness fixes
5. Admin scalability refactor (targeted refetch) — lowest priority

---

## VERIFICATION CHECKLIST (apply after every rebuilt piece)
1. node --check per changed backend file
2. Full Express route-mount test, zero throws
3. npx tsc --noEmit per changed area (early warning, not final authority)
4. VITE_API_BASE_URL=... npx vite build — real authority
5. Route-matching audit — every frontend call vs real backend routes
6. CSS isolation check — data-app counts (student=17, admin=13, superadmin=10, faculty=13)
7. Package a zip checkpoint after EVERY meaningful chunk — do not accumulate unsaved work.

## IMPORTANT ARCHITECTURE NOTE
This v10-derived baseline mounts adminWriteRoutes at `/api/admin` (NOT `/api/admin/manage`), and has only ONE `adminApi` wrapper (no separate adminManageApi). Content management endpoints live in a SEPARATE controller (`contentManagementController.js`) from the pre-existing student-facing `contentController.js` — don't confuse the two. Always verify actual route mount points in server.js before assuming a prefix.

## RECURRING SANDBOX ISSUE
`node_modules` in both frontend/ and backend/ gets wiped unpredictably mid-session, sometimes between consecutive tool calls. Always `npm install` before trusting a build/check failure is a real code bug — confirmed false-alarm pattern multiple times.

