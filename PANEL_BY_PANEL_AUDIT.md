# Towsoth Edu — Panel-by-Panel Audit

**Date:** 2026-09-27
**Order:** Super Admin → Admin → Faculty → Student
**Evidence:** each app's code, plus two automated checks run on 2026-09-27:
- a live browser pass that opened every sidebar page and clicked every non-destructive button;
- a code scan for buttons with no action and for fake behaviour (`alert()`, simulated delays, "coming soon" text, hard-coded sample data).

Things that looked wrong were then confirmed with the running backend.

---

## How to read this

| Mark | Meaning |
|---|---|
| ✅ **Works** | Uses real data and does what it says. |
| ⚠️ **Partial** | Works, but something is missing, wrong or hard-coded. |
| ❌ **Fake / dead** | Shows made-up data, does nothing when clicked, or is a "coming soon" placeholder. |
| 🔁 **Make dynamic** | Hard-coded today. It should come from data or from the institution's template / academic policy. |
| 🆕 **To build** | Doesn't exist yet and is needed. |
| 🎨 **Alignment / UI** | Layout, wording, popups, phone-size problems. |

Each page has a table: **Item → Status → What happens now → What to do**.

---

## 1. Top priorities (in order)

These break real use or put wrong data on screen. Do these first.

| # | Where | Problem | What to do |
|---|---|---|---|
| 1 | Student → every test / quiz / previous paper | ❌ **The test window always shows the same 10 physics questions (Faraday's law, Lenz's law)**, whatever the subject. The score is saved as a real result and feeds analytics, mastery, mistakes, fix plans, rankings and career fit. | 🆕 Build a **question bank**: faculty add questions per subject/topic. Tests draw from it. Until then, hide "Start test". |
| 2 | Login, all roles | ❌ **No "Forgot password"**, and **an institution admin cannot reset a student's or teacher's password**. Only the Super Admin can. | 🆕 A self-service reset link/OTP by email, plus "Reset password" for the admin on students, faculty and staff. |
| 3 | Student → My Subjects (syllabus) | ❌ **Topics are auto-generated placeholders** ("Physics: Foundations / Core Principles / Advanced Applications / Exam-Level Mastery"). They're shared across all institutions by subject name, and nobody can write the real syllabus. | 🆕 **Syllabus management**: units/chapters/topics per subject, per institution, written by admin or faculty. |
| 4 | Faculty → Assessments | ⚠️ **No weightage field.** Every assessment counts equally in the grade, so a 10-mark quiz weighs the same as the end-semester exam. The server already accepts a weightage. | Add a **weightage** input, and warn when a subject's weights don't add up to 100. |
| 5 | Admin → grade screens | 🔁 Admin GPA, risk and "top performer" still use a **hard-coded 10-point table** and fixed thresholds (6.0 / 7.0 / 7.5 / 8.5, 75% attendance). The institution's own grading policy is ignored. | Use the academic policy (grading scale, pass mark, minimum attendance) that students already see. |
| 6 | Super Admin → System Configuration | ❌ **All 3 settings are saved but never used.** "Allow new institution signups: off" doesn't block anything, the maintenance banner is never shown, and "trial days" does nothing. | Enforce them, or remove them. |
| 7 | Super Admin → Institutions → Feature Access, and Plans | ❌ **4 of 6 feature switches do nothing** (Timetable, Analytics, Research, Custom integrations). **Plan user and storage limits aren't enforced.** An institution stores only a plan *tier*, not which plan. | Enforce each switch on server and screen, enforce plan limits, and store the plan itself. |
| 8 | Student and Faculty | 🆕 **Nobody but the admin can see the timetable.** Students and teachers have no timetable page. **Faculty-scheduled exams don't appear in the student's "Upcoming Tests"**, which only lists the student's own planner tasks. | A "My Timetable" page for both, "Today's classes" on both dashboards, and faculty assessments listed as upcoming exams. |
| 9 | Admin → Course Content vs Student learning pages | ❌ Student learning screens read **~27 content types** (formula sheets, concepts, mistakes, learning paths, previous-year papers…). The admin can upload only **3** (notes, videos, practice/assignment). **Previous Year Papers is always empty.** | Add those content types to the upload form (at least previous papers, practice sets and formula sheets), or hide the student sections nobody can fill. |
| 10 | Admin and Super Admin notification bells | ❌ **Always empty.** Only faculty and students ever get notifications. | Send the right events, e.g. student joined via link, low attendance or failing students (admin); new institution or security alert (Super Admin). |

---

## 2. Already fixed during this review

| What was wrong | Fix | Checked |
|---|---|---|
| **Add Institution failed for every plan.** The wizard sent the plan's feature names (`basic_dashboard`…) as institution features, and the server rejected them (400). | The wizard sends only real feature switches. | Live API: create went from 400 to 201 |
| **Faculty attendance mixed subjects.** Opening Subject B showed Subject A's marks for that day, and pressing Save copied them into B. | The roster loads per subject (the API now requires `subjectId`). | API tests updated |
| **Student "Mock Test", "Practice weak topics", "View results & fix plans" and task links** opened the grades page. | Each opens its real section (Upcoming, Mistakes, Fix Plans). | Type check passes |
| **Career planner and Career Assessment were JEE/NEET only**, and the assessment had fake parts: a fixed "confidence 75%", "28s" when no timing existed, a fake 3-second "AI analysis", salary lists, and an `alert()` button. | Rebuilt on per-template career catalogues (college / school / entrance exams / skills). Scores come from real results only and show which subjects they used. The dead "View Comparison" button now works. | Type check passes |

---

## 3. Problems that affect every panel

| Area | Status | Details | What to do |
|---|---|---|---|
| Password recovery | ❌ | No "Forgot password"; admins can't reset users' passwords. | See priority #2. |
| Notifications | ⚠️ | Only faculty and students receive them. Student notification switches (test reminders, daily study…) are saved but never checked, and no scheduled reminders exist. | Honour the switches; add scheduled reminders (test tomorrow, attendance low). |
| Popups | 🎨 | Browser `alert()` / `confirm()` / `prompt()` boxes are used in: Admin Institution Branding (every save message), Timetable export, Student and Staff remove/deactivate, joining-link revoke, Super Admin Emergency Controls, Student Revision Plan. | Use the app's own dialogs and toasts. |
| Phone and tablet | 🎨 | Super Admin and Admin use fixed 3–4 column grids and wide tables. The student app mostly adapts; faculty partly. | Responsive grids; tables should scroll sideways or turn into cards. |
| Dead code | 🧹 | **113 source files are never loaded** by the app (full list in §8). Several contain fake buttons or fake data. | Delete them so they can't be revived by mistake. |
| Wording | 🔁 | Admin, Faculty and parts of Student still say "Stream", "Batch", "Subject", "GPA", "Midterm". Their institution template says e.g. Programme / Semester / Mid-semester exam (college) or Class / Section / Teacher (school). | Read labels from the institution template (already available to every app). |
| Large institutions | ⚠️ | Most lists load everything at once, with no server paging (Super Admin users capped at 100–500, admin students / faculty / attendance, activity logs 200–300). | Server-side paging, search and date filters. |

---

## 4. SUPER ADMIN

**Sidebar:** Dashboard · Institutions · Plans & Features · Roles & Permissions · Users · AI Control Center · Data & Compliance · Billing & Monetization · Security Center · Analytics & Intelligence · System Configuration · Governance & Policies · Activity Log · Emergency Controls

### 4.0 Top bar
| Item | Status | What happens now | What to do |
|---|---|---|---|
| System status indicator | ✅ | Shows normal / frozen / killed from the server; opens Emergency Controls. | — |
| Search box | ⚠️ | Finds institutions and users but only **jumps to the section**, not to that record. | Open the matching institution or user directly. |
| Notifications bell | ❌ | Always "No notifications yet". Nothing ever notifies the Super Admin. | 🆕 Alerts for new institutions, security events, plan limits reached. |
| Profile → Change password / Activity log / Log out | ✅ | Work. | 🆕 Two-factor sign-in for the Super Admin. |

### 4.1 Dashboard
| Item | Status | What happens now | What to do |
|---|---|---|---|
| KPI cards (active institutions, users, faculty, suspended) | ✅ | Real counts. | Make cards clickable (open the filtered list). |
| Institution growth chart (6 months) | ✅ | Real, from creation dates. | — |
| Recent activity | ✅ | Last 10 real audit entries. | Link each entry to the Activity Log. |
| Feature adoption chart | ⚠️ | Real percentages, but 4 of the 6 features do nothing (see 4.2). | Show only enforced features, or enforce them all. |
| User breakdown | ✅ | Real. | — |
| "Real-time" / "Last updated" | ⚠️ | Loads once; "Last updated" is the page's render time. | Auto-refresh every minute plus a Refresh button. |
| Layout | 🎨 | Fixed 4- and 3-column grids. | Responsive grid. |
| 🆕 Missing | | Plan distribution, institutions near plan limits, open security alerts, estimated monthly revenue. | |

### 4.2 Institutions
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Search (name / country) | ✅ | Works. | — |
| **"Filter" button** | ❌ | **No action at all.** | Open real filters (status, type, country, plan) or remove it. |
| Plan dropdown | 🔁 | Hard-coded "Enterprise / Pro / Starter". | Fill it from the real plan list. |
| Add Institution | ✅ | Wizard creates the institution and admin, and shows credentials. (Plan bug fixed, §2.) | See wizard rows below. |
| Suspend / Resume | ✅ | Work, with confirmation. | — |
| Archive | ⚠️ | Works, but **an archived institution can't be restored** (no button), although the message says "can be reversed". | Add "Restore". |
| Change Plan | ✅ | Works. | Should also update the institution's features and limits. |
| Header "Institution ID #…" | 🎨 | Shows the long internal database id. | Short readable code. |
| Overview → "Active Users" | ⚠️ | Actually **all** students + faculty, not active ones. | Rename, or count active users. |
| Overview → "Storage Usage" | ❌ | **Always "0 GB"**; storage isn't tracked. | Track uploads per institution, or hide the card. |
| Overview → details | ✅ | Type, country, dates. | 🔁 Show the institution's template (e.g. "College & University") and academic policy. |
| Feature Access toggles | ⚠️ | The switch saves, but **only Attendance and AI Scoring are enforced**, and only on faculty routes. Timetable / Analytics / Research / Custom Integrations change nothing. | Enforce each on server and screen, hide switched-off modules; remove "Custom Integrations" until integrations exist. |
| Plan & Billing tab | ⚠️ | Plan name, feature count and Change Plan only. | Billing history once billing exists. |
| **Structure / Users / Activity Logs tabs** | ❌ | **Placeholder text**: "… view would display detailed information here". | 🆕 Structure: its programmes / batches / subjects. Users: its accounts with actions. Logs: its audit entries. |
| 🆕 Edit institution | | An edit API exists, but no screen uses it. | "Edit details": name, type, contact, time zone, session. |
| 🆕 Institution admin account | | Can't view, reset or resend the institution admin's login from here. | Add it. |

**Add Institution wizard (6 steps)**
| Step | Status | Notes / What to do |
|---|---|---|
| 1 Basic details | ✅ | 11 institution types, time zones, country, session. 🔁 Show what each type gets (its template). |
| 2 Branding | ✅ | Colours and display name. |
| 3 Plan & features | ✅ (fixed) | 🔁 Prices show "$" (hard-coded currency); should follow the platform currency (₹ for India). |
| 4 Structure setup | ❌ | "Auto-create structure (Science, Commerce, Arts…)" is **only saved — nothing is created**, and the list is school-only. 🆕 Create a starter structure from the institution's template, or remove the step. |
| 5 Admin account | ⚠️ | Works. The "invitation email will be sent" promise holds only if email (SMTP) is configured; otherwise credentials are shown on screen. Say so. |
| 6 Review & confirm | ✅ | — |

### 4.3 Plans & Features
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Plan list / select | ✅ | Works. | — |
| Create New Plan | ⚠️ | Only name, tier and price; **user and storage limits silently default to 50 users / 1 GB**. | Add limit fields and a description. |
| Edit Features / Save | ⚠️ | Features are **free text** and not linked to the real feature switches. | Pick from the real switches plus a separate list of plan perks. |
| Edit name / price / limits | 🆕 | Not possible after creation. | Add. |
| Deprecate / delete plan | 🆕 | Not possible (a status field exists). | Add. |
| Wording | ⚠️ | "Enforced for institutions on this plan" is wrong: enforcement is per institution, and changing plan doesn't sync features. | Sync features on plan change. |
| Currency | 🔁 | "$" hard-coded. | Platform setting. |

### 4.4 Roles & Permissions
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Role list + user counts | ✅ | 4 fixed roles, real counts, honest note. | — |
| Custom roles / permissions | 🆕 | Don't exist. | Colleges need sub-roles such as HOD, Exam Cell, Accounts, Librarian and Class Coordinator. |

### 4.5 Users
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Search, status / role / institution filters | ✅ | Work. | Server-side paging (list is capped). |
| Export Users (CSV) | ✅ | Downloads. | — |
| Manage → Reset password | ✅ | Temporary password (emailed if SMTP is set). | — |
| Manage → Force logout | ✅ | Works. | — |
| Manage → Suspend (reason required) / Reactivate | ✅ | Platform-level hold the institution admin can't undo. | — |
| Manage → Email | ✅ | Opens the mail app. | — |
| 🆕 Missing | | Edit user; add another Super Admin; last-login filter. | |

### 4.6 AI Control Center
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Usage cards and 3 AI modules | ✅ | Real request counts (faculty assistant, career insight, admin analytics). | — |
| 🆕 Missing | | Whether the AI key is configured; a platform-wide AI on/off; usage per institution; cost estimate. | |

### 4.7 Data & Compliance
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Audit Trail tab + Export | ✅ | Last 200 real entries, search, CSV. | Duplicates the Activity Log page; merge them. |
| Data Retention tab | ❌ | Text list of intended periods; **nothing enforces it** (only security events really expire after 90 days). | 🆕 Scheduled clean-up job, or label it "policy only". |
| Consent Management tab | ❌ | "Isn't built yet". | 🆕 Record consent for terms and privacy (needed under India's data-protection law). |
| Compliance Reports tab | ❌ | "Isn't built yet". | 🆕 Per-user data export and deletion requests. |

### 4.8 Billing & Monetization
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Total institutions, plan distribution | ✅ | Real. | — |
| Revenue / invoices / payments | ❌ | Honest "not built" note. | 🆕 Payment gateway (e.g. Razorpay), invoices, renewals, trials, failed-payment handling. Show *estimated* monthly revenue from plan prices now. |

### 4.9 Security Center
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Events (filters, details, Refresh, CSV report) | ✅ | Real security log. | — |
| Active Sessions, Security Policies, Threat Monitoring tabs | ✅ | Real. | — |

### 4.10 Analytics & Intelligence
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Users, institutions, activity level, plan pie, feature adoption | ✅ | Real snapshot. | 🆕 Trends over time (daily active users, new students per week) once history is stored. |

### 4.11 System Configuration
| Item | Status | What happens now | What to do |
|---|---|---|---|
| "Allow new institution signups" | ❌ | Saved; **creation isn't blocked** when off. | Enforce in create-institution. |
| "Default trial period" | ❌ | Saved; **no trials exist**. | Build trials with billing, or remove. |
| "Maintenance banner" | ❌ | Saved; **never shown to anyone**. | Show it at the top of every app. |
| Save Changes | ✅ | Saves. | — |

### 4.12 Governance & Policies
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Whole page | ❌ | Information only ("none of this is built yet"), including developer wording ("Previously misleading — now corrected") that customers shouldn't see. | 🆕 Manage policy documents (privacy policy, terms, acceptable use) with versions, and record which version each user accepted. |

### 4.13 Activity Log
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Role tabs, status filter, search, Refresh, Auto-refresh, Export, detail view, copy JSON | ✅ | Real (last 300 entries). | Server paging and date range. |

### 4.14 Emergency Controls
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Kill switch / Freeze | ✅ | Enforced platform-wide (the Super Admin is never locked out). | 🎨 Use the app's dialog, not browser confirm/prompt; **make the reason required**. |
| Current system status | ✅ | Real database check. | — |
| Force restart / Restore from backup | ❌ | Disabled placeholders; **no backups exist**. | 🆕 Automated daily database backups plus a tested restore. |

---

## 5. ADMIN (institution)

**Sidebar (default "Operational" mode):** Dashboard · Academic Structure (Overview, Streams, Batches, Subjects) · Students (Student Dashboard, Student Management, Student Performance & Risk) · Faculty (Faculty Management, Faculty Rating & Evaluation) · Staff (Staff Dashboard, Staff Management) · Course Content · Assessments · Attendance · Timetables · System Settings · Institution Branding · Import Data

Hidden in this mode: Analytics, Staff Performance, Global Rankings.

> ⚠️ **"Admin modes"** (Onboarding / Operational / Analytical / Power) exist only in the browser. They hide sidebar pages, and their "audit log" is a local record of mode switches. This is confusing next to the Super Admin's real feature switches.
> **What to do:** remove the modes. Show a page if the Super Admin has enabled it and the admin has permission.

### 5.0 Header
| Item | Status | What to do |
|---|---|---|
| Institution name, session, logo | ✅ | — |
| Notifications | ❌ | Always empty; nothing notifies admins (see §3). |
| Change password / Log out | ✅ | — |

### 5.1 Dashboard
| Item | Status | What happens now | What to do |
|---|---|---|---|
| "Needs attention" cards (at-risk, attendance) + buttons | ✅ | Real counts; buttons open pages. | 🔁 Risk must use the academic policy (priority #5). |
| "AI Insights" card | ❌ | "N active dashboard insights" counts **static widget settings**; no AI involved. | Remove, or show real on-demand insights. |
| Quick overview stats | ⚠️ | Real. "Active Batches" counts **all** batches, including completed and archived. | Count only active batches. |
| Recent activity | ✅ | Real institution activity. | — |
| **Activity row menu "Open details" / "Archive"** | ❌ | **Does nothing** (empty handler). | Open the related record, or remove the menu. |
| Welcome banner, Dismiss | ✅ | — | — |

### 5.2 Academic Structure → Overview
| Item | Status | What to do |
|---|---|---|
| Programme → batch → subject → faculty tree | ✅ | 🔁 Use template words. |
| "Add Stream" | ⚠️ | Only navigates to the Streams page; open the form directly. |

### 5.3 Streams (Programmes)
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Add / Edit / Archive / Restore | ✅ | Work (the server checks against the template). | — |
| Level options | 🔁 | Hard-coded UG / PG / Diploma. | From the template (college adds PhD / Certificate; school: Primary…Senior Secondary; coaching / training have their own). |
| Duration | 🔁 | Always "Years". | Years or months from the template. |
| Word "Stream" | 🔁 | — | Programme / Class / Course by template. |

### 5.4 Batches
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Add / Edit / Archive, stream filter, capacity bar | ✅ | Work. | — |
| **"View Details"** (completed batches) | ❌ | **No action.** | Open a batch detail (students, subjects, results). |
| 🆕 Current semester and promotion | | A batch has no "current semester", and there's no "promote to next semester / year". | Essential for colleges. |
| 🆕 End year from programme length | | Typed by hand. | Calculate it. |

### 5.5 Subjects
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Add / Edit / Delete, filters, faculty shown | ✅ | Work. | — |
| Semester options | 🔁 | Fixed 1–8 (5-year programmes need 10). | From the template and programme length; hide for schools / coaching. |
| Credits | ⚠️ | Whole numbers only (1.5 credits is common). | Allow halves; hide for non-credit templates. |
| 🆕 Syllabus | | — | Units / topics per subject (priority #3). |
| 🆕 Electives | | Students can't choose electives. | Elective groups plus student choice. |

### 5.6 Student Dashboard
| Item | Status | What to do |
|---|---|---|
| Averages, batch table, alerts | ✅ | 🔁 Label and value on the institution's scale (CGPA / GPA / %) via policy. |

### 5.7 Student Management
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Search, stream / batch / risk / status filters | ✅ | Work. | Server paging for big lists. |
| Columns, More Filters, Export CSV | ✅ | Work. | — |
| Joining Links (list / revoke) | ✅ | Work. | 🎨 Replace the browser confirm. |
| Add New Student (with joining link) | ✅ | Works. | — |
| Row menu: Activate / Deactivate, Remove | ✅ | Work. | 🎨 Browser confirm → app dialog. |
| 🆕 View profile / Edit student | | No screen, though the API exists: name, roll number, phone, **move batch**. | Add. |
| 🆕 Reset password | | Missing (priority #2). | Add. |
| 🆕 Bulk actions | | — | Move batch, deactivate, send joining links. |
| Projects / Research papers / Patents columns and tags | ❌ | **Nothing anywhere records projects, papers or patents**, so they're always empty and tags like "Research-Oriented" never appear. | 🆕 Let students or faculty add projects and publications (important for colleges), or remove the columns. |

### 5.8 Student Performance & Risk
| Item | Status | What happens now | What to do |
|---|---|---|---|
| List, filters, detail with reasons | ✅ | Real. | 🔁 Thresholds are hard-coded ("GPA below 6.0", "Target 7.5"); use the policy. |
| Flag for review | ✅ | Saves. | — |
| Notify faculty | ✅ | Sends a notification to the student's faculty. | — |
| Contact parent | ❌ | Disabled; no parent system. | 🆕 Parent/guardian contact and alerts (guardian phone is already collected at joining). |
| Add note | ❌ | Disabled; not built. | 🆕 Internal notes. |

### 5.9 Faculty Management
| Item | Status | What happens now | What to do |
|---|---|---|---|
| List (paged), department filter, Add Faculty | ✅ | Work. | — |
| Row → Assign Subject (assign / remove) | ✅ | Works. | — |
| 🆕 Edit / Deactivate / Remove faculty | | APIs exist; no buttons. | Add. |
| 🆕 Reset password, profile, timetable | | — | Add. |

### 5.10 Faculty Rating & Evaluation
| Item | Status | What to do |
|---|---|---|
| Ratings from students, sort, filters | ✅ | — |

### 5.11 Staff Dashboard / Staff Management / Staff Performance
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Staff Dashboard counts | ✅ | Real. | "Recent Activity" is the whole institution's feed; rename or filter to staff. |
| Staff Management: add, filters, export, activate / deactivate, remove | ✅ | Work. Staff are records only (they can't sign in). | 🆕 Staff sign-in if needed (e.g. accounts, library). |
| Staff Performance: record review, sort, filters | ✅ | Works (hidden in Operational mode). | Show it in the sidebar. |

### 5.12 Course Content
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Upload Content (notes, video, practice set, assignment, reference) | ✅ | Works (file storage needs Cloudinary keys). | 🆕 More types: **previous-year papers**, formula sheets, question sets (priority #9). |
| All / Published / Draft tabs, filters | ✅ | Filter correctly (demo has no content). | — |
| Delete | ✅ | Works. | — |
| 🆕 Edit / Publish / Unpublish | | API exists; no buttons. | Add. |
| 🆕 Faculty uploads | | Only the admin can upload. | Let faculty upload for their own subjects. |

### 5.13 Assessments
| Item | Status | What to do |
|---|---|---|
| Real list, filters | ✅ | Read-only. 🆕 Admin edit / delete, marks moderation, lock results, publish a semester result. |

### 5.14 Attendance
| Item | Status | What to do |
|---|---|---|
| Programme → batch → subject filters, per-student % | ✅ | 🔁 Colours use a fixed 75%; use the policy minimum. 🆕 Admin can't correct a record; add corrections with a reason (audited). 🆕 Eligibility (detention) list before exams. |

### 5.15 Timetables
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Class periods (time slots) | ✅ | Create works. | 🆕 Edit / delete a period. |
| Schedule class, Remove | ✅ | Work. | 🆕 Show teacher / room clashes before saving; room list. |
| Week / Day view | ✅ | Work once a batch is chosen. | — |
| Export | ⚠️ | Works; uses `alert()` when no batch is chosen. | 🎨 Use an inline message. |
| Workload / distribution / utilisation | ✅ | Real. | — |
| 🆕 Visible to students and faculty | | They can't see it (priority #8). | — |

### 5.16 System Settings
| Item | Status | What happens now | What to do |
|---|---|---|---|
| "Admin Mode Audit Log" (Export JSON / Clear) | ❌ | A **browser-only** log of UI mode changes, not a real audit log. | Remove. |
| "Feature Control Hub" → Enable Feature | ⚠️ | Only shows or hides sidebar pages in this browser. | Remove (see the modes note in §5). |
| User counts, recent activity | ✅ | Real. | — |
| 🆕 **Academic Policy** | | The API is ready; no screen. | Grading scale (CGPA / GPA / %), pass mark, minimum attendance, show rankings. |
| 🆕 Institution profile | | — | Contact details, academic session, time zone. |

### 5.17 Institution Branding
| Item | Status | What to do |
|---|---|---|
| Colours, logo upload / remove, watermark, footer, reset, roll back | ✅ | 🎨 Every result is shown with a browser `alert()`; use toasts. |

### 5.18 Import Data
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Import wizard (students / faculty / staff / structure), column mapping, per-row results, credentials download | ✅ | Real. | ⚠️ Sends one request per row (2,000 rows = 2,000 requests); 🆕 bulk import on the server. |
| History, Templates tabs | ✅ | Real. | — |

### 5.19 Analytics / Global Rankings (hidden in Operational mode)
| Item | Status | What to do |
|---|---|---|
| Analytics charts, on-demand AI insights | ✅ | Show in the sidebar. AI works once a key is set. |
| Global Rankings (anonymous comparison with other institutions) | ✅ | Show in the sidebar. |

---

## 6. FACULTY

**Sidebar:** Dashboard · My Subjects · Assessments & Grading · Attendance · Reports · Communication · AI Assistant · Change password

**Header:** notifications (real), institution name, log out.

| Page / Item | Status | What happens now | What to do |
|---|---|---|---|
| **Dashboard** — counts, recent assessments, pending-grading card | ✅ | Real. | 🆕 "Today's classes" (timetable), students below minimum attendance. |
| **My Subjects** — subject–batch list, expand students | ✅ | Real, read-only. | 🆕 Syllabus progress (units covered), upload material. |
| **Assessments** — "+ New Assessment" | ⚠️ | Creates it (subject, name, type, total marks, date). **No weightage** (priority #4). | Add weightage; 🔁 type names from the template ("Mid-semester exam"). |
| Assessments — Grade (marks + feedback, Save) | ✅ | Works; students see marks at once. | 🆕 Marks CSV upload; "publish marks" / lock step. |
| 🆕 Edit / Delete assessment | | Not possible. | Add. |
| **Attendance** — subject / date, Present / Absent / Late / Excused, Save | ✅ (fixed) | Works per subject; low-attendance alert goes to the student. | 🆕 "Mark all present", count summary, period number (two classes of the same subject on one day overwrite each other). |
| **Reports** — by batch, by subject | ✅ | Real. | 🆕 Export. |
| **Communication** — message own students | ✅ | Real. | — |
| **AI Assistant** — insights tab | ✅ | Real (weak topics shared by 2+ students; low-attendance batches vs policy). | — |
| AI Assistant — Generate (practice problems, chapter test, revision plan, lesson plan) | ✅ | Works with an AI key (rate-limited); "not configured" message without. | 🔁 Names are coaching-style ("Daily Practice Problems"); use template-appropriate names (e.g. "Tutorial sheet" for colleges). |
| 🆕 Missing pages | | — | My timetable, upload notes / material, my ratings, profile, leave requests. |

---

## 7. STUDENT

**Main menu:** Dashboard · Analytics · Leaderboard (only if the institution shows rankings) · Learning Hub · My Subjects · Tests & Results · Plan My Journey · Messages · Towsoth Global · Settings

**Header:** search (template-aware), notifications (real, every 2 minutes), change password, log out.

### 7.1 Dashboard
| Item | Status | What to do |
|---|---|---|
| Messages (upcoming task-test, attendance below minimum, subjects below pass mark, today's tasks) | ✅ | 🆕 Faculty-scheduled exams, today's classes. |
| Workspace cards (subjects, CGPA / attendance / last test, tasks + target, community) | ✅ | Live refresh every minute. |
| Dismiss, Manage, View progress, card clicks | ✅ | — |

### 7.2 Analytics
| Item | Status | What to do |
|---|---|---|
| Charts (weekly, daily, subject mastery, activity) + next-action button | ✅ | ⚠️ Test-based numbers come from the fake questions (priority #1). |

### 7.3 Leaderboard
| Item | Status | What to do |
|---|---|---|
| Live anonymous ranking, subject tabs, week / month / all-time, opt-in via Focus Mode | ✅ | Hidden and blocked when the institution turns rankings off. ⚠️ Based partly on fake-question tests (priority #1). |

### 7.4 Learning Hub
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Continue learning, revision due, weak topics, recent resources | ✅ | Real. | — |
| Quick actions (Start revision, Continue, Practice weak topics, Quick revision, Mock test, View all) | ✅ (fixed) | Open the right sections. | — |
| "Recommended for you" | ⚠️ | Comes from a content type nobody can upload. | Upload support, or hide. |
| **"Revise Now"** (on a revision card) | ❌ | **No action.** | Open that topic's revision. |

### 7.5 Revision Plan
| Item | Status | What to do |
|---|---|---|
| Choose subject / topics / priority, Add to plan, save plan | ✅ | Saves to the server. 🎨 Validation uses `alert()`; show inline messages. |

### 7.6 My Subjects
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Subject list (from the batch, auto-synced) | ✅ | Real. | — |
| Topics / chapters | ❌ | **Generic placeholders** (priority #3). | Real syllabus. |
| Topic view → **"VIEW MATERIAL"** | ❌ | **No action.** | Open the material. |
| Notes & Resources → **"Watch", "Download", "Start", "Open →"** | ❌ | **No action.** | Wire to the uploaded files. |
| Notes & Resources → "AI explanation" | ❌ | Shows "coming soon". | Build or remove. |
| Revision Planner → **"Filter", "View Notes"** | ❌ | **No action.** | Wire or remove. |
| Subject resources (videos / notes) | ⚠️ | Only what the admin uploaded for that subject. | Faculty uploads (5.12). |

### 7.7 Tests & Results (workspace)
| Section | Status | What happens now | What to do |
|---|---|---|---|
| **Grades & Attendance** (first item) | ✅ | New: CGPA / SGPA by semester (college) or % and grades (school / coaching), credits, attendance with "can miss N / must attend N", grade-band legend, feedback. | — |
| **Upcoming Tests** | ⚠️ | Only the student's own planner "test" tasks; **faculty exams aren't listed**. | Show faculty assessments with date and syllabus. |
| Upcoming → **"START QUIZ" / "Start"** | ❌ | Opens the test window with **the same 10 physics questions** (priority #1). | Question bank. |
| Upcoming → **"View Syllabus"** (×2), **"Execute Complete Fix Plan", "Retry Weak Concepts", "View Solutions"** | ❌ | **No action.** | Wire or remove. |
| **Previous Year Papers** (college name; "PYQ Solver" for coaching) | ❌ | **Always empty** (can't be uploaded), and opening one starts the same fake test. | Upload plus a real paper viewer / test. |
| **Recent Test Scores** — list / grid, type filter, detailed analysis | ✅ | Real results, but of fake-question tests. | — |
| **Mistake Analysis** — list / card, Fix Now | ✅ | Real (same caveat). | — |
| Fix plan detail → **"Start Fix Plan Now", "Schedule for Later"** | ❌ | **No action.** | Create planner tasks from the plan. |
| **Fix Plans** — list, mark complete | ✅ | Real. | — |
| Performance analytics → **"View Fix Plan"** (×2) | ❌ | **No action.** | Open the fix plan. |

### 7.8 Plan My Journey
| Section | Status | What happens now | What to do |
|---|---|---|---|
| Daily Tasks — add, complete, open task | ✅ | Real. | — |
| Goals & Targets | ⚠️ | Real progress; **the target can't be set** (the goals API is ready, the screen isn't). | Editable "Target CGPA / %" (and target rank where rankings are on). |
| Career plan + Career Assessment | ✅ (rebuilt) | Per-template paths; real fit with the subjects it used; compare; AI insight on request. | AI insight needs a key (shows a clear message without one). |
| Progress Tracking | ✅ | Real. | — |
| Progress Analytics | ⚠️ | Real. 🔁 The attendance tile uses a fixed 75%. | Use the policy minimum. |
| **AI Mentor** | ❌ | "AI Mentor Coming Soon". | Build or remove from the menu. |

### 7.9 Towsoth Global
| Section | Status | What to do |
|---|---|---|
| Challenges — start challenge (adds to plan) | ✅ | "Add revision" couldn't be clicked in the automated pass; check it manually. |
| Peer Insights | ✅ | Real batch comparison. |
| Community — study circles, strategy boards, doubt exchange | ✅ | Real. |

### 7.10 Messages
| Item | Status | What to do |
|---|---|---|
| Threads with own faculty, send | ✅ | — |

### 7.11 Settings
| Item | Status | What happens now | What to do |
|---|---|---|---|
| Focus mode, theme | ✅ | Saved on the server; theme applies. | — |
| Notification switches | ❌ | Saved but **never honoured** (see §3). | Honour them. |
| **Motivation tone** | ❌ | Saved; **has no visible effect** (only an unused component reads it). | Use it in messages, or remove. |
| **AI intensity** | ❌ | Saved; **used nowhere**. | Use it or remove. |
| **Language (English / Hinglish / Simple)** | ⚠️ | Changes only the Settings page's own labels. | Translate the app, or remove. |
| Change password | ✅ | Works. | — |

---

## 8. Dead code to delete (never loaded by the app)

These 113 files are never reached from the app's entry point. The main components:

- **Admin:** `components/GlobalHeader.tsx` (contains a Logout button with no action), `imports/AppShell.tsx`, `components/PrimarySidebar.tsx`, `layouts/DashboardLayout.tsx`, `components/layout/Breadcrumb.tsx`, `components/modals/StudentDetailModal.tsx`, `components/shared/FilterBar.tsx`, `components/shared/SearchBar.tsx`, `components/pages/Dashboard.tsx`, `components/dashboard/SmartDashboard.tsx`, `features/dashboard/IntelligenceDashboard.tsx`, `components/admin/{AdminModeSelector, AdminStateIndicator, BrandingAuditLog, ExperienceModeToggle, FeatureTogglePanel, SystemHealthMonitor}.tsx`, `hooks/useStudentManagementData.tsx`, `components/ErrorBoundary.tsx`.
- **Student:** `features/subjects/components/{VideoPlayerPage, EnhancedLearnSection, LearningPath, PracticeSection, TestSystemPage, WeakTopicsPage, WeakTopicsSection, RevisionModePage, TopicResourcesPage, ChapterTopicsPage, EnterpriseTopicSelectionPage, DividedLearnSection, AIGuidancePanel}.tsx`, the matching copies in `shared/components/subjects/`, `features/planner/components/{AddTaskModal, FocusMode, FocusModeSession, PointsSummary, TimetableDrawer}.tsx`, `features/tests/TestsPage.tsx`, `components/StudentProgressActions.tsx`, `features/dashboard/components/PlanJourneyWorkspace.tsx`, `features/leaderboard/components/TowsothGlobalWorkspace.tsx`, the unused sample topic list in `topicCatalog.ts`, `utils/motivationMessages.ts`.
- **Super Admin:** `imports/Desktop1.tsx`.

Several of these hold fake content, e.g. a video page that says "This would start a download in a real implementation" and posts fake "Comment posted!" messages. Deleting them prevents anyone wiring them back in by mistake.

---

## 9. Build plan (suggested order)

1. **Stop wrong data.**
   - Question bank and real tests (#1).
   - Weightage in assessments (#4).
   - Admin calculations on the academic policy (#5).
2. **Accounts.**
   - Forgot password.
   - Admin resets passwords.
   - Edit student / faculty screens, move batch.
   - Faculty deactivate / remove.
3. **College essentials.**
   - Syllabus management (#3).
   - Batch current semester and promotion.
   - Timetable for students and faculty (#8).
   - Faculty exams in "Upcoming Tests".
   - Academic Policy settings page.
   - Template words across Admin and Faculty.
4. **Content.**
   - Faculty uploads.
   - Previous-year papers and more content types (#9).
   - Edit / publish content.
   - Wire the dead student buttons in My Subjects and Tests (or remove them).
5. **Platform controls that really work.**
   - Feature switches enforced and plan limits (#7).
   - System Configuration settings (#6).
   - Notifications for Admin and Super Admin (#10).
   - Honour the student notification switches.
   - Real backups.
6. **Clean-up and polish.**
   - Delete the dead code.
   - Replace browser popups.
   - Remove "admin modes".
   - Remove or build the "coming soon" items (AI Mentor, AI explanation, parent contact, notes).
   - Mobile layouts for Admin and Super Admin.
   - Server-side paging.
7. **Later.**
   - Billing and payments.
   - Consent and data requests.
   - Policy documents.
   - Custom roles (HOD, Exam Cell).
   - Projects and publications.
   - Parent accounts.

Related: [GENERALIZATION_PROGRESS.md](GENERALIZATION_PROGRESS.md) (institution templates work), [AUDIT_REPORT.md](AUDIT_REPORT.md) (earlier security and correctness audit).
