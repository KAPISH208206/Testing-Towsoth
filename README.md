# Towsoth Edu — Unified Platform

One React app (port 3000) serving Student, Admin, and Super Admin panels, backed by
one Express + MongoDB server (port 5000). Faculty has a backend role but no UI yet.

---

## 1. Project Structure

```
towsoth-edu/
├── backend/                 ← Express + MongoDB, port 5000
│   ├── server.js            ← entry point
│   ├── .env.example         ← safe template for local configuration
│   ├── models/               (Student, Faculty, Admin, SuperAdmin, Institution, Plan, etc.)
│   ├── controllers/
│   ├── routes/
│   └── middleware/
└── frontend/                ← unified React app, port 3000
    └── src/
        ├── App.tsx           ← root router: one login, then /student|/admin|/super-admin|/faculty
        ├── student/          ← student panel (untouched internals)
        ├── admin/            ← admin panel (untouched internals)
        └── superadmin/       ← super admin panel (untouched internals)
```

---

## 2. Setup

### Backend

```bash
cd backend
npm install
```

Confirm MongoDB is running locally on the default port (`mongodb://localhost:27017`).
Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` to your development
database. Deployment environments must provide `MONGO_URI` through their environment
settings. Do not commit `.env` files.

```bash
npm run dev
```

You should see:
```
✅  MongoDB connected: ...
✅  Super Admin bootstrapped: superadmin@towsoth.dev
✅  Master Admin bootstrapped: admin@towsoth.dev
🚀  Towsoth Edu backend running on http://localhost:5000
```

The bootstrap accounts are only created once — if you've already run this before and
they exist, you'll just see the server start without the bootstrap lines, which is fine.

Seed the 3 default plans (needed for Super Admin → Plans, and for creating institutions):

```bash
npm run seed
```

### Backend E2E tests

Use a separate MongoDB database whose name includes `test`, `testing`, or `e2e`.
Set `NODE_ENV=test` and `MONGO_TEST_URI` in the backend environment before starting
the backend, then run `npm run test:e2e` from `backend`. The server refuses to start
in test mode without that isolated test database configuration.

### Frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**.

---

## 3. Login Credentials (bootstrapped automatically)

| Role | Email | Password |
|---|---|---|
| Super Admin | `superadmin@towsoth.dev` | `SuperAdmin@123` |
| Admin | `admin@towsoth.dev` | `Admin@123` |

There are no pre-seeded Student or Faculty accounts — you create those yourself via
the Admin panel during testing (see below), which is itself part of what needs testing.

---

## 4. Manual Testing Checklist

Test in this order — later steps depend on data created in earlier ones.

### 4.1 — Auth & Routing

- [ ] Go to `localhost:3000`. You should see one login screen (not three).
- [ ] Log in as **Super Admin**. You should land on `/super-admin/dashboard`.
- [ ] Refresh the page. You should stay logged in (session persists).
- [ ] Log out (top-right menu). You should return to the login screen.
- [ ] Log in as **Admin**. You should land on `/admin/dashboard`.
- [ ] While logged in as Admin, manually edit the URL to `/super-admin/dashboard`. You
      should be redirected back to `/admin/dashboard` (Admin cannot access Super Admin).
- [ ] Try logging in with a wrong password. You should see a clear error message, not
      a crash or blank screen.
- [ ] Try logging in with an email that doesn't exist. Same — clear error, no crash.

### 4.2 — Super Admin Panel

- [ ] **Dashboard**: loads without error, shows institution/user counts (will be low —
      only 1 institution and 2 users exist at this point).
- [ ] **Institutions**: list may be empty at first since no Institution document exists
      yet. Create one via the "Add Institution" wizard:
  - [ ] Click Add Institution, fill all steps, pick a plan, submit.
  - [ ] Confirm it appears in the list immediately after.
  - [ ] Try submitting with a missing required field (e.g. no admin email) — you
        should see a validation error, the wizard should NOT close.
- [ ] **Institutions → Suspend**: suspend the institution you just created, confirm its
      status updates to "suspended" in the UI without a page refresh.
- [ ] **Institutions → Resume**: resume it, confirm status flips back to "active".
- [ ] **Institutions → Change Plan**: change its plan, confirm the new plan name shows.
- [ ] **Users**: should show the Super Admin and Admin accounts (and the new
      institution's admin account, if you created one above).
- [ ] **Users → Suspend**: suspend a user, confirm status updates.
- [ ] **Users → Force Logout**: click it on a user, confirm it succeeds (returns a
      success toast).
- [ ] **Users → Reset Password**: click it, confirm success toast. Check your backend
      terminal — if `SMTP_HOST` is blank in `.env`, the email is logged to console
      instead of sent. Confirm you see a `📧 [EMAIL — DEV MODE]` block with a temp
      password printed there.
- [ ] **Plans**: should show Starter/Pro/Enterprise (from `npm run seed`).
- [ ] **Audit Logs / System Logs**: should show entries for every action you just took
      above (institution created, suspended, user suspended, etc.) with real timestamps.

### 4.3 — Admin Panel

Log out, log back in as Admin (`admin@towsoth.dev`).

- [ ] **Dashboard**: loads, shows 0 students / 0 faculty initially (expected — none
      created yet).
- [ ] Sidebar layout: confirm the sidebar does NOT overlap the main content, and stays
      fixed while the content area scrolls independently.

**Create the foundational structure first (students/faculty need a stream + batch to exist):**

- [ ] There's currently no "Add Stream" / "Add Batch" UI button — these write endpoints
      exist on the backend (`POST /api/admin/streams`, `POST /api/admin/batches`) but
      have no button wired to them yet. **You will need to create a stream and a batch
      directly via an API testing tool (Postman/Insomnia/curl) before student creation
      will work**, since the Add Student form requires picking an existing stream/batch
      from a dropdown that will be empty otherwise. See section 4.5 below for exact
      request shapes.

**Once a stream and batch exist:**

- [ ] **Students → Add Student**: fill the form. Leave email blank on purpose first.
  - [ ] Submit. Confirm success toast says "welcome email sent".
  - [ ] Check the backend terminal for the dev-mode email log — confirm the auto-generated
        email looks like `<rollno>@towsoth.dev` and the password shown equals the roll
        number you entered.
  - [ ] Confirm the new student appears in the Students list immediately.
- [ ] **Add Student again**, this time with a real email and the SAME roll number + same
      batch as before. Confirm you get a clear "roll number already exists in this batch"
      error, and the modal stays open (doesn't fake-succeed).
- [ ] **Add Student** with an email that's already used by another student. Confirm a
      clear duplicate-email error.
- [ ] **Faculty → Add Faculty**: fill the form, submit. Confirm success toast, confirm a
      temporary password was emailed (check backend terminal dev-log).
- [ ] **Add Faculty** again with the same email. Confirm duplicate-email error.
- [ ] Browse Students/Faculty/Streams/Batches list pages — confirm everything you
      created shows up, and the data persists after a full page refresh (proves it's
      really in MongoDB, not just local React state).

### 4.4 — Student Panel

- [ ] Log out from Admin. Log in using the student account you just created — email is
      either what you typed, or `<rollno>@towsoth.dev` if you left it blank — and
      password = the roll number.
- [ ] Confirm you land on `/student/dashboard`, NOT the admin or super-admin panel.
- [ ] Click around Subjects, Tests, Planner, Analytics, Leaderboard — confirm each page
      loads without a blank screen or console error (open browser dev tools → Console
      tab while doing this).
- [ ] Log out. Confirm you return to the shared login screen.

### 4.5 — API Edge Cases (use Postman/Insomnia/curl — UI doesn't cover these)

First, log in via `POST http://localhost:5000/api/auth/login` with admin credentials to
get an `accessToken`, then include `Authorization: Bearer <token>` on the requests below.

**Create a Stream (needed before students can be added via the UI):**
```
POST http://localhost:5000/api/admin/streams
Body: { "name": "JEE 2025", "code": "JEE25", "programType": "UG", "duration": 2 }
```

**Create a Batch:**
```
POST http://localhost:5000/api/admin/batches
Body: { "name": "Batch A", "streamId": "<the stream _id from the response above>", "academicYear": "2025-26" }
```

**Edge cases to manually try and confirm they fail gracefully (not a 500 crash):**
- [ ] `POST /api/admin/students` with no `name` → expect 400, not a crash.
- [ ] `POST /api/admin/batches` with a `streamId` that doesn't exist → expect 400
      ("selected stream does not exist"), not a crash.
- [ ] `DELETE /api/admin/streams/:id` on a stream that has batches under it → expect
      409 conflict, not a silent delete that orphans the batches.
- [ ] Hit any `/api/admin/*` or `/api/super-admin/*` endpoint with NO Authorization
      header → expect 401, not data leaking through.
- [ ] Hit any `/api/super-admin/*` endpoint using an **Admin's** token (not Super
      Admin's) → expect 403 (role guard working).
- [ ] Wait 15+ minutes without using the app, then try any action → access token should
      expire; confirm the frontend automatically refreshes it (you stay logged in) rather
      than silently failing.

---

## 5. What to report back to me

For anything that fails, please send:
1. Which step above
2. What you expected vs. what actually happened
3. The exact error message (browser console AND backend terminal output)
4. Network tab → the failing request's status code and response body, if it's an API call

This is the fastest way for me to fix it precisely rather than guessing.

---

## 6. Known, Already-Acknowledged Gaps (not bugs — just not built yet)

- Faculty has no panel UI yet — backend role/login works, frontend shows a placeholder.
- No "Add Stream" / "Add Batch" / "Add Subject" buttons in the Admin UI yet — the
  backend endpoints exist (tested manually per 4.5 above), but only Student/Faculty
  creation has a UI button so far.
- Super Admin's Billing, Security Center, Governance, Compliance, System Logs (the
  infra-log one, not Audit Logs), AI Control Center, and Roles & Permissions sections
  are still UI-only mock data — no backend exists for these by design (no real
  subscription billing or security-event pipeline exists yet).
- The "joining link" self-service student onboarding flow (separate from the direct
  Add Student modal) is UI-only, not backed by a real API yet.
