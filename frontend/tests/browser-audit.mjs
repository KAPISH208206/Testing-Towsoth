// Browser workflow audit for all four panels.
//
// Starts an in-memory MongoDB, the real backend (test mode, mail sink) on
// :5000 (the Vite dev proxy target) and Vite on :3000, seeds one institution
// with an admin, a faculty member and a student through the real API, then
// drives Chrome through each panel's login and main sections. It records
// uncaught page errors, console errors, failed requests and 5xx API calls.
//
//   npm run audit:browser
//
// Uses the installed Chrome (no Playwright browser download). Nothing here
// touches a deployed environment.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(HERE, "..");
const BACKEND_ROOT = path.resolve(FRONTEND_ROOT, "../backend");
const require = createRequire(path.join(BACKEND_ROOT, "package.json"));
const { MongoMemoryServer } = require("mongodb-memory-server");

const API = "http://localhost:5000/api";
const BASE = "http://localhost:3000";
const MAIL_LOG = path.join(FRONTEND_ROOT, "tests", ".browser-mail.jsonl");
const BACKEND_LOG = path.join(FRONTEND_ROOT, "tests", ".browser-backend.log");
const VITE_LOG = path.join(FRONTEND_ROOT, "tests", ".browser-vite.log");

const SA_EMAIL = "superadmin@towsoth.dev";
const SA_PASSWORD = "SuperAdmin@123";
const ADMIN_EMAIL = "admin@browser.audit";
const ADMIN_PW = "AdminPass1!browser";
const FACULTY_EMAIL = "faculty@browser.audit";
const FACULTY_PW = "FacultyPass1!browser";
const STUDENT_EMAIL = "student@browser.audit";
const STUDENT_PW = "StudentPass1!browser";

const results = [];
const failures = [];
const consoleIssues = [];
const apiIssues = [];

const record = (role, page, ok, detail = "") => {
  results.push({ role, page, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  [${role}] ${page}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(`[${role}] ${page}: ${detail}`);
};

const waitFor = async (url, timeoutMs = 90000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
};

const readFileSafe = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");

const mailToken = (to, kind) => {
  const messages = readFileSafe(MAIL_LOG).split("\n").filter(Boolean).map((line) => JSON.parse(line));
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].to !== to) continue;
    const match = messages[i].html.match(new RegExp(`\\/${kind}\\/([a-f0-9]{64})`, "i"));
    if (match) return match[1];
  }
  return null;
};

const callApi = async (method, endpoint, { token, body } = {}) => {
  const headers = { Origin: BASE, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + endpoint, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${endpoint} → ${res.status} ${json?.message || ""}`);
  return json;
};

const apiLogin = (identifier, password) =>
  callApi("POST", "/auth/login", { body: { identifier, password } });

const seed = async () => {
  const sa = await apiLogin(SA_EMAIL, SA_PASSWORD);
  const SA = sa.data.accessToken;

  let plans = (await callApi("GET", "/super-admin/plans", { token: SA })).data.plans;
  let plan = plans.find((p) => p.tier === "pro");
  if (!plan) {
    plan = (await callApi("POST", "/super-admin/plans", {
      token: SA,
      body: { name: "Pro", tier: "pro", price: 49, userLimit: 1000, storageLimit: 50, features: [] },
    })).data.plan;
  }

  const created = await callApi("POST", "/super-admin/institutions", {
    token: SA,
    body: {
      name: "Browser Audit College",
      type: "College",
      planId: plan._id,
      adminName: "Browser Admin",
      adminEmail: ADMIN_EMAIL,
      featuresEnabled: ["attendance", "timetable"],
    },
  });
  const institution = created.data.institution;

  const adminToken = mailToken(ADMIN_EMAIL, "activate");
  if (!adminToken) throw new Error("No activation email for the institution admin");
  await callApi("POST", `/auth/activate/${adminToken}`, { body: { password: ADMIN_PW } });
  const admin = await apiLogin(ADMIN_EMAIL, ADMIN_PW);
  const AA = admin.data.accessToken;

  const stream = (await callApi("POST", "/admin/streams", {
    token: AA,
    body: { name: "BSc Computer Science", code: "BSC-CS" },
  })).data.stream;
  const batch = (await callApi("POST", "/admin/batches", {
    token: AA,
    body: { name: "2026–2030", streamId: stream.id, academicYear: "2026-27" },
  })).data.batch;
  const subject = (await callApi("POST", "/admin/subjects", {
    token: AA,
    body: { name: "Data Structures", code: "DS101", streamId: stream.id, batchId: batch.id, credits: 4 },
  })).data.subject;

  const student = (await callApi("POST", "/admin/students", {
    token: AA,
    body: { name: "Browser Student", rollNo: "BA-001", email: STUDENT_EMAIL, batchId: batch.id },
  })).data;
  const faculty = (await callApi("POST", "/admin/faculty", {
    token: AA,
    body: {
      name: "Browser Faculty",
      email: FACULTY_EMAIL,
      department: "Computer Science",
      designation: "Assistant Professor",
      subjectIds: [subject.id],
      batchIds: [batch.id],
    },
  })).data;

  const completeFirstLogin = async (email, tempPassword, newPassword) => {
    const session = await apiLogin(email, tempPassword);
    await callApi("POST", "/auth/change-password", {
      token: session.data.accessToken,
      body: { currentPassword: tempPassword, newPassword },
    });
  };
  await completeFirstLogin(STUDENT_EMAIL, student.credentials.temporaryPassword, STUDENT_PW);
  await completeFirstLogin(FACULTY_EMAIL, faculty.credentials.temporaryPassword, FACULTY_PW);

  return { slug: institution.slug, institutionName: institution.name };
};

const attachIssueCollectors = (page, role) => {
  page.on("pageerror", (err) => consoleIssues.push({ role, kind: "pageerror", text: err.message }));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/React DevTools|Download the React DevTools/i.test(text)) return;
    // The browser logs every 4xx as a console error. API 5xx and failed
    // requests are tracked separately; expected 404 probes (unknown slug)
    // must not be counted twice.
    if (/Failed to load resource.*404/i.test(text)) return;
    consoleIssues.push({ role, kind: "console", text });
  });
  page.on("requestfailed", (req) => {
    const error = req.failure()?.errorText || "failed";
    if (/ERR_ABORTED|NS_BINDING_ABORTED/i.test(error)) return;
    consoleIssues.push({ role, kind: "requestfailed", text: `${req.method()} ${req.url()} — ${error}` });
  });
  page.on("response", (res) => {
    if (res.status() < 500) return;
    const url = res.url();
    // AI insights are expected to report "not configured" when no key exists.
    if (res.status() === 503 && /insight|ai\/|ai-control/i.test(url)) return;
    apiIssues.push({ role, status: res.status(), text: `${res.request().method()} ${url}` });
  });
};

const uiLogin = async (page, loginPath, identifier, password) => {
  await page.goto(BASE + loginPath, { waitUntil: "domcontentloaded" });
  await page.locator("#login-identifier").waitFor({ timeout: 20000 });
  await page.locator("#login-identifier").fill(identifier);
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: /^Sign in$/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 20000 });
  await page.waitForTimeout(1500);
};

const visit = async (role, page, name, action, expectText) => {
  const before = consoleIssues.length + apiIssues.length;
  try {
    if (typeof action === "string") await page.goto(BASE + action, { waitUntil: "domcontentloaded" });
    else await action();
    if (expectText) await page.getByText(expectText, { exact: false }).first().waitFor({ timeout: 12000 });
    await page.waitForTimeout(1000);
    const added = consoleIssues.slice(before).concat(apiIssues.slice(before));
    record(role, name, true, added.length ? `${added.length} issue(s) recorded` : "");
  } catch (err) {
    record(role, name, false, err.message.split("\n")[0]);
  }
};

const clickSidebar = (page, label) =>
  page.getByRole("button", { name: label, exact: true }).first().click();

const assertNoErrorBoundary = async (page) => {
  const boundary = page.getByText(/something went wrong|unexpected error/i).first();
  if (await boundary.isVisible().catch(() => false)) throw new Error("error boundary rendered");
};

const main = async () => {
  fs.writeFileSync(MAIL_LOG, "");
  fs.writeFileSync(BACKEND_LOG, "");
  fs.writeFileSync(VITE_LOG, "");

  const mongo = await MongoMemoryServer.create({ instance: { dbName: "towsoth_browser_test" } });
  const uri = mongo.getUri("towsoth_browser_test");

  const backendEnv = {
    ...process.env,
    NODE_ENV: "test",
    PORT: "5000",
    MONGO_URI: uri,
    MONGO_TEST_URI: uri,
    CLIENT_ORIGIN: BASE,
    APP_URL: BASE,
    TRUST_PROXY_HOPS: "0",
    JWT_ACCESS_SECRET: randomBytes(48).toString("hex"),
    JWT_REFRESH_SECRET: randomBytes(48).toString("hex"),
    SUPER_ADMIN_NAME: "Super Admin",
    SUPER_ADMIN_EMAIL: SA_EMAIL,
    SUPER_ADMIN_PASSWORD: SA_PASSWORD,
    TEST_MAIL_LOG: MAIL_LOG,
  };
  const backendLog = fs.createWriteStream(BACKEND_LOG, { flags: "a" });
  const backend = spawn(process.execPath, ["server.js"], { cwd: BACKEND_ROOT, env: backendEnv, stdio: ["ignore", "pipe", "pipe"] });
  backend.stdout.pipe(backendLog);
  backend.stderr.pipe(backendLog);

  const viteLog = fs.createWriteStream(VITE_LOG, { flags: "a" });
  const vite = spawn(process.execPath, [path.join(FRONTEND_ROOT, "node_modules/vite/bin/vite.js"), "--port", "3000", "--strictPort"], {
    cwd: FRONTEND_ROOT,
    env: { ...process.env, BROWSER: "none" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  vite.stdout.pipe(viteLog);
  vite.stderr.pipe(viteLog);

  let browser;
  try {
    await waitFor(`${API}/health`);
    await waitFor(BASE);
    const seedData = await seed();
    record("seed", "institution + admin + faculty + student created and activated", true, seedData.slug);

    browser = await chromium.launch({ channel: "chrome", headless: true });

    // ── Super Admin ────────────────────────────────────────
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      attachIssueCollectors(page, "super-admin");
      await visit("super-admin", page, "login", async () => {
        await uiLogin(page, "/login", SA_EMAIL, SA_PASSWORD);
      }, "Dashboard");
      const sections = [
        "Institutions", "Plans & Features", "Roles & Permissions", "Users", "AI Control Center",
        "Data & Compliance", "Billing & Monetization", "Security Center", "Analytics & Intelligence",
        "System Configuration", "Governance & Policies", "Activity Log", "Emergency Controls",
      ];
      for (const label of sections) {
        await visit("super-admin", page, label, async () => {
          await clickSidebar(page, label);
          await assertNoErrorBoundary(page);
        });
      }
      await visit("super-admin", page, "logout", async () => {
        // Logout lives in the profile dropdown, not in the sidebar.
        await page.locator('button:has-text("Super Admin")').last().click();
        await page.getByRole("button", { name: /^Logout$/ }).click();
        await page.locator("#login-identifier").waitFor({ timeout: 15000 });
      });
      await context.close();
    }

    // ── Institution Admin (branded login) ──────────────────
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      attachIssueCollectors(page, "admin");
      await visit("admin", page, "branded login shows the institution", async () => {
        await page.goto(`${BASE}/login/${seedData.slug}`, { waitUntil: "domcontentloaded" });
        await page.getByText("Browser Audit College", { exact: false }).first().waitFor({ timeout: 15000 });
      });
      await visit("admin", page, "login + dashboard", async () => {
        await uiLogin(page, `/login/${seedData.slug}`, ADMIN_EMAIL, ADMIN_PW);
      }, "Dashboard");
      await visit("admin", page, "Academic Structure", async () => {
        await clickSidebar(page, "Academic Structure");
        await assertNoErrorBoundary(page);
      });
      // Child pages live under collapsible groups in the sidebar.
      const adminNav = [
        ["Programmes"],
        ["Batches"],
        ["Subjects"],
        ["Students", "Student Management"],
        ["Student Performance & Risk"],
        ["Faculty", "Faculty Management"],
        ["Assessments"],
        ["Attendance"],
        ["Academic Policy"],
        ["Institution Branding"],
      ];
      for (const steps of adminNav) {
        const label = steps[steps.length - 1];
        await visit("admin", page, label, async () => {
          for (const step of steps) await clickSidebar(page, step);
          await assertNoErrorBoundary(page);
        });
      }
      // The policy page must be backed by the real API, not a placeholder.
      await visit("admin", page, "Academic Policy reads the real policy", async () => {
        await clickSidebar(page, "Academic Policy");
        await page.getByText("Pass mark", { exact: false }).first().waitFor({ timeout: 10000 });
        await page.getByText("Show rankings to students", { exact: false }).first().waitFor({ timeout: 10000 });
      });
      // One real write workflow: save a policy change, reload, and confirm the
      // server kept it (not just optimistic UI).
      await visit("admin", page, "Academic Policy save persists", async () => {
        await clickSidebar(page, "Academic Policy");
        await page.locator("#pass-mark").fill("44");
        await page.getByRole("button", { name: /Save academic policy/ }).click();
        await page.getByText("Academic policy updated", { exact: false }).first().waitFor({ timeout: 10000 });
        await page.reload({ waitUntil: "domcontentloaded" });
        await clickSidebar(page, "Academic Policy");
        await page.waitForFunction(() => document.querySelector("#pass-mark")?.value === "44", { timeout: 15000 });
      });
      await visit("admin", page, "Academic Policy rejects an invalid pass mark", async () => {
        await clickSidebar(page, "Academic Policy");
        const input = page.locator("#pass-mark");
        await input.fill("101");
        // The browser's own constraint validation blocks submission before
        // the handler can send a bad value to the API.
        if (await input.evaluate((el) => el.checkValidity())) {
          throw new Error("a pass mark above 100 passed form validation");
        }
      });
      await context.close();
    }

    // ── Faculty ────────────────────────────────────────────
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      attachIssueCollectors(page, "faculty");
      await visit("faculty", page, "login + dashboard", async () => {
        await uiLogin(page, "/login", FACULTY_EMAIL, FACULTY_PW);
      }, "Dashboard");
      for (const label of ["My Subjects", "Assessments & Grading", "Attendance", "Reports", "Communication", "AI Assistant"]) {
        await visit("faculty", page, label, async () => {
          await clickSidebar(page, label);
          await assertNoErrorBoundary(page);
        });
      }
      await context.close();
    }

    // ── Student ────────────────────────────────────────────
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      attachIssueCollectors(page, "student");
      await visit("student", page, "login + dashboard", async () => {
        await uiLogin(page, "/login", STUDENT_EMAIL, STUDENT_PW);
      }, "Dashboard");
      const routes = [
        ["My Subjects", "/student/my-subjects"],
        ["Tests & Guidelines", "/student/tests-guidelines"],
        ["Analytics", "/student/analytics"],
        ["Leaderboard", "/student/leaderboard"],
        ["Learning Hub", "/student/learning-hub"],
        ["Revision Plan", "/student/revision-plan"],
        ["Plan Journey", "/student/plan-journey"],
        ["Global", "/student/towsoth-global"],
        ["Settings", "/student/settings"],
        ["Messages", "/student/messages"],
      ];
      for (const [label, route] of routes) {
        await visit("student", page, label, async () => {
          await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
          await assertNoErrorBoundary(page);
        });
      }
      await context.close();
    }

    // ── Public token/recovery screens ──────────────────────
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      attachIssueCollectors(page, "public");
      await visit("public", page, "forgot password page", async () => {
        await page.goto(`${BASE}/forgot-password`, { waitUntil: "domcontentloaded" });
        await page.getByText("Forgot password", { exact: false }).first().waitFor({ timeout: 10000 });
      });
      await visit("public", page, "invalid activation link screen", async () => {
        await page.goto(`${BASE}/activate/not-a-valid-token`, { waitUntil: "domcontentloaded" });
        await page.getByText("This activation link is invalid", { exact: false }).first().waitFor({ timeout: 10000 });
      });
      await visit("public", page, "invalid reset link screen", async () => {
        await page.goto(`${BASE}/reset-password/not-a-valid-token`, { waitUntil: "domcontentloaded" });
        await page.getByText("This password reset link is invalid", { exact: false }).first().waitFor({ timeout: 10000 });
      });
      await visit("public", page, "unknown institution slug still renders login", async () => {
        await page.goto(`${BASE}/login/no-such-institution`, { waitUntil: "domcontentloaded" });
        await page.locator("#login-identifier").waitFor({ timeout: 10000 });
      });
      await context.close();
    }

    // ── Mobile pass (375 px) ───────────────────────────────
    {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true });
      const page = await context.newPage();
      attachIssueCollectors(page, "student-mobile");
      await visit("student-mobile", page, "login + dashboard at 375px", async () => {
        await uiLogin(page, "/login", STUDENT_EMAIL, STUDENT_PW);
      }, "Dashboard");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      record("student-mobile", "no horizontal overflow on the dashboard", overflow <= 2, `overflow ${overflow}px`);
      await visit("student-mobile", page, "settings at 375px", async () => {
        await page.goto(`${BASE}/student/settings`, { waitUntil: "domcontentloaded" });
        await assertNoErrorBoundary(page);
      });
      await context.close();
    }
  } finally {
    await browser?.close().catch(() => {});
    backend.kill();
    vite.kill();
    await mongo.stop();
    backendLog.end();
    viteLog.end();
  }

  const dedupe = (items) => [...new Set(items.map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x));
  const consoleUnique = dedupe(consoleIssues);
  const apiUnique = dedupe(apiIssues);

  console.log(`\n══════ ${results.filter((r) => r.ok).length}/${results.length} browser checks passed ══════`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  ${f}`);
  }
  if (consoleUnique.length) {
    console.log("\nConsole / page errors:");
    for (const c of consoleUnique.slice(0, 40)) console.log(`  [${c.role}] ${c.kind}: ${c.text.split("\n")[0]}`);
  }
  if (apiUnique.length) {
    console.log("\nAPI 5xx responses:");
    for (const a of apiUnique.slice(0, 40)) console.log(`  [${a.role}] ${a.status} ${a.text}`);
  }
  if (!consoleUnique.length && !apiUnique.length) console.log("\nNo console errors or failed API responses recorded.");

  const ok = failures.length === 0 && apiUnique.length === 0;
  if (!ok) console.log(`\nBackend log: ${BACKEND_LOG}\nVite log: ${VITE_LOG}`);
  process.exit(ok ? 0 : 1);
};

main().catch((err) => {
  console.error(`❌  Browser audit failed: ${err.message}`);
  process.exit(1);
});
