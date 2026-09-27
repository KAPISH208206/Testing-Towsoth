# Institution Templates — Progress & Next Steps

**Last updated:** 2026-09-25
**Goal (from the owner):** make the platform work for any education provider through templates (college, school, coaching, training), with **college first**. No messaging app for now. Logic must be complete and correct, and data that can update itself should do so automatically (e.g. the leaderboard).

## Current state

| Check | Result |
|---|---|
| API end-to-end suite (`backend/tests/e2e-api.mjs`) | **436 / 436 pass** |
| Frontend type check (`npx tsc --noEmit` in `frontend/`) | **0 errors** |
| Frontend production build | **Passes** |
| New endpoints covered by the e2e suite | **Not yet**. Checked by hand only (see "Remaining work", step 8) |
| Browser crawl of the 4 apps since these changes | **Not yet run** |

> ✅ **Career planner finished (2026-09-27):** per-template catalogues on the frontend, the planner and the Career Assessment rebuilt on them. For the full panel-by-panel list of remaining work, see [PANEL_BY_PANEL_AUDIT.md](PANEL_BY_PANEL_AUDIT.md).

---

## How templates work

The **institution type** (set by the Super Admin) picks a **template**. The **institution admin** can then adjust the **academic policy** within it. Every app reads both from one endpoint: `GET /api/institution/profile`.

| Institution type | Template | Grading default | Pass mark | Min. attendance | Rankings default |
|---|---|---|---|---|---|
| College, University | `college` | 10-point CGPA (UGC grades O, A+ … P, F) | 40% | 75% | On |
| School | `school` | Percentage + grades | 33% | 75% | **Off** (minors) |
| Coaching Institute, Tutoring Centre | `coaching` | Percentage + grades | 40% | 75% | On |
| Training Institute, Skill Development Centre, Vocational Institute, Online Academy, Corporate Training | `training` | Percentage + grades | 50% | 80% | On |
| Other | `general` | Percentage + grades | 40% | 75% | On |

**What a template controls:**
- **Terminology.** For example, a college says Programme / Batch / Subject / Semester / Enrollment No.; a school says Class / Section / Teacher / Term; training says Cohort / Module / Trainer / Learner.
- **Academic structure.** Programme levels, duration in years or months, whether subjects are split into semesters, and whether credits are used.
- **Assessment type names.** For a college, "Midterm" is shown as "Mid-semester exam"; for a school, as "Half-yearly exam".
- **Student features.** Previous papers, career planner and rankings.
- **Career catalogue.** `college` (jobs & higher studies), `school` (streams & degrees), `entrance` (JEE / NEET / CAT / CLAT / UPSC / SSC …) or `skills` (job roles).

**Rules applied everywhere (one implementation each):**
- **Subject mark.** Graded assessments are combined by weightage, normalised over what's graded so far (equal weights if none is set).
- **Grades.** A grade comes from the scale's bands, and anything below the pass mark is always F. Grades are given on the one-decimal figure the student sees.
- **SGPA / CGPA.** Credit-weighted grade points. Zero-credit subjects don't count towards the average.
- **Attendance.** Late counts as attended; Excused counts neither way. The minimum is a whole-number percentage, and "classes you can miss" / "classes you must attend" are worked out with exact integer maths.
- **Rankings.** Computed live from real results on every request and anonymous (only you see your own name). When the institution turns rankings off, no rank is computed or returned anywhere.

---

## Done

### Backend
| File | What |
|---|---|
| `utils/grading.js` (new) | Grading scales (cgpa10, gpa4, percentage), `gradeFor`, `subjectPercentage`, `weightedAverage`, `attendanceStanding`, `describeScale` |
| `utils/institutionTemplates.js` (new) | The 5 templates, type → template mapping, `resolveAcademicPolicy`, `institutionProfile`, `validateAcademicPolicy`, `templateCatalog`, `ALL_PROGRAM_TYPES` |
| `utils/institutionProfile.js` (new) | `loadInstitutionProfile(institutionId)` |
| `utils/careerCatalogs.js` (new) | Career paths per catalogue, with the subject keywords that count as evidence |
| `models/Institution.js` | `academicPolicy` { gradingScale, passPercentage, attendanceMinimum, showRankings }. Unset fields fall back to the template |
| `models/Stream.js` | `programType` accepts every template's levels (each write is checked against the institution's own template) |
| `models/Student.js` | `targetGrade` + `targetGradeScale` (a target set on an old scale is treated as outdated) |
| `controllers/institutionProfileController.js` + `routes/institutionRoutes.js` (new) | `GET /api/institution/profile` (any signed-in user, own institution only); `PUT /api/admin/institution/academic-policy` (validated, audit-logged); `GET /api/super-admin/templates` |
| `controllers/adminWriteController.js` | Programme / batch / subject writes are validated against the template (levels, duration, semester range, credits in 0–40 halves, subject type, start ≤ end year, capacity). Defaults come from the template, and messages use the institution's words |
| `controllers/studentResultsController.js` | Full grade report: per-subject mark, grade, points, credits; SGPA per semester; CGPA / overall %; earned credits; attendance with can-miss / must-attend. Exported as `buildResultsReport` for reuse |
| `controllers/studentGoalsController.js` + `routes/student_goalsRoutes.js` (new) | `GET/PUT /api/student/goals`: target grade on the institution's scale; target rank only where rankings are on |
| `controllers/dashboardController.js` | Rewritten on real data in the institution's terms: CGPA, attendance and target tiles; alerts for attendance below the minimum and for subjects below the pass mark. Removed the fabricated "Active Topics = subjects × 4" and the always-"—" PYQ tile |
| `controllers/leaderboardController.js`, `progressController.js` | Rankings switch enforced (403 / no rank). Progress attendance now excludes Excused |
| `controllers/careerController.js` | Fit from the institution's catalogue and the student's real evidence (faculty grades first, then practice). Each fit lists the subjects it used; paths without enough evidence are left out |
| `controllers/facultyController.js` | Low-attendance notification uses the institution's minimum and says how many classes to attend. Batch insights counted Late as absent and used a hard-coded 75% (both fixed). AI generator told the institution type |
| `controllers/peerInsightsController.js`, `globalBenchmarkController.js` | Same attendance rule (Excused not counted) |
| `controllers/adminAnalyticsController.js` | AI prompt uses the institution's terms, scale and rules |
| `tests/e2e-api.mjs` | Stream-level test updated ("PhD" is valid for colleges; another template's level is rejected) |

### Frontend
| File | What |
|---|---|
| `src/services/grading.ts` (new) | TypeScript version of the grading maths, plus `gradeRanges` (the effective marks range per grade once the pass mark is applied) and `formatGradeValue` |
| `src/services/institutionProfile.tsx` (new) | `InstitutionProfileProvider`, `useInstitutionProfile`, `useTerms`, `assessmentTypeLabel`. Loaded once per session, cached per user, always revalidated |
| `src/App.tsx`, `src/auth/auth.ts` | Provider wired for admin / faculty / student; the cached profile is cleared on sign-out |
| `student/config/navigationConfig.ts`, `layouts/StudentLayout.tsx` | Menu follows template features and words ("My Subjects" / "My Modules"; Leaderboard only where rankings are on) |
| `student/components/RequireFeature.tsx` (new), `student/App.tsx` | Leaderboard route guarded. The Tests workspace now opens on grades |
| `student/shared/components/Header.tsx` | Search entries follow the template; the profile line shows the role word, not `targetRank` |
| `student/components/workspaces/*` | "Tests & Results" workspace; section labels from the template; previous papers hidden where off |
| `student/features/tests/components/ClassResultsSection.tsx` | Rebuilt as **Grades & Attendance**: CGPA/SGPA by semester, per-subject grades with credits and points, attendance with can-miss / must-attend, a grade-band legend and assessment grades. Refreshes every minute |
| `student/services/testService.ts` | Types for the new report |
| `student/services/queryClient.ts` | **Automatic updates.** Data older than 1 minute refreshes when a page opens or the tab regains focus (previously it never refetched on remount or focus). Leaderboard, dashboard and results refresh every 60 s; progress every 2 min |
| `student/features/dashboard/hooks/useDashboard.ts` | One shared live `/dashboard` request (it used to fetch twice) |
| `student/services/goalsService.ts` (new) | Goals API client and hooks. **Written, not yet used by any screen** |
| Deleted (dead code, never rendered, contained fake "+5 rank" data) | `LearningLoopPanel`, `AnalyticsView` (subjects), `PracticeWorkspace`, `MicroFixSession`, `SubjectCard`, `DailyTaskSection`, their re-export stubs, `getAnalyticsViewContent` |

### Decisions taken (easy to change, in `backend/utils/institutionTemplates.js`)
- Rankings are on by default everywhere except schools. Any admin can switch them.
- College grading uses the UGC choice-based credit system bands (O = 10 … P = 4 at 40%).
- Excused absences don't count towards or against attendance.

---

## Remaining work (in order)

### 1. ✅ DONE: Career planner, frontend
- New `student/data/careerCatalogs.ts`: descriptive content for every path in `backend/utils/careerCatalogs.js`. **The ids must match.** Drop the old per-path static `skillMatch` / `aiMatchConfidence` / `aiInsight`.
- Update `FutureIntelligencePage.tsx`:
  - pick the catalogue from `template.careerCatalog`
  - show `basedOn` (the subjects actually used) instead of `topSkills`
  - handle `null` skill values and paths without a fit
  - use `labels.careerPlanner`
  - send only `careerId` to the insight endpoint
- Update the types in `careerService.ts` to the new response.
- Rewrite `CareerAssessmentSystem.tsx` on the catalogue. Interest questions map to paths; the score combines interest, real fit and aptitude, with the breakdown shown. Remove:
  - the fake 3-second "AI analysis" and the constant "confidence 75%"
  - the "28s" fallback
  - the discipline score averaged with itself
  - the salary / IIT lists
  - the `alert()` button (it should open the path in the planner)

### 2. ▶ START HERE: Student app, finish the template pass
- `GoalsOverview.tsx`: a target card on the institution's scale using `goalsService.ts`, showing current value, gap and an editable target. The rank card only when `rankingsEnabled`, with an editable target rank.
- `ProgressAnalytics.tsx`: the attendance tile uses the policy minimum; the rank tile only when rankings are on.
- Settings: hide the "rank change" alerts when rankings are off.
- Exam-specific copy: `EnhancedLearnSection` ("JEE/NEET level"), `CommunityPage` placeholder, `motivationMessages` samples ("Electrostatics"), `useStudentProgress` unlock names ("PYQ Solver").
- `TestsPage` per-test rank: check `testController` and hide the rank when rankings are off.

### 3. Admin panel
- `admin/utils/calculations.ts`: replace the hard-coded 10-point table and the 8.5 / 7.0 / 6.0 / 75% thresholds with `services/grading.ts` and the policy. Risk becomes: High = failing or below the minimum attendance; Medium = within 15 marks of the pass mark or within 5 points of the attendance minimum. Count only published assessments.
- Labels via `useTerms()` in the sidebar ("Streams" → Programmes / Classes / Courses), page titles, forms and tables.
- Programme form: level options and the duration unit come from the template. Subject form: semester and credits only where the template uses them. Assessment type names via `assessmentTypeLabel`.
- New **Academic Policy** settings page: grading scale, pass mark, minimum attendance, rankings. Calls `PUT /admin/institution/academic-policy` and then `setProfile`.
- Explain on the Student Performance / Risk page how risk is worked out. Send the scale with the AI insights request.

### 4. Faculty app
- Labels and assessment type names from the template; AI generator type names suited to the template; attendance insights show the institution's minimum.

### 5. Super Admin
- Add Institution wizard and institution details: show what each type gets (`GET /super-admin/templates`). Warn when changing an institution's type (its words and defaults change).

### 6. Tests and verification
- **e2e groups:**
  - `/institution/profile` for each role
  - policy validation, audit log and isolation between institutions
  - known marks → exact subject %, grade, points, SGPA, CGPA
  - can-miss / must-attend
  - goals, including an outdated target after a scale change
  - rankings off → 403 and no rank on the dashboard or progress
  - template validation of programme / batch / subject
  - career fit evidence and the insight's `careerId` validation
- Install **vitest**. Add `src/services/grading.test.ts`, which checks the TypeScript and backend grading agree on random inputs, plus `gradeRanges` edge cases.
- Browser crawl of all 4 apps at desktop and **mobile (375 px)** widths.
- Update `AUDIT_REPORT.md` with this work.

### Not planned now
- Messaging for admins / Super Admin (per the owner).
- Live SMTP, Cloudinary or AI keys. Their "not configured" paths are tested; real keys still need to be added.
