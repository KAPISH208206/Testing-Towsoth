// End-to-end API suite: drives the real business workflow over HTTP and
// exercises every backend route, including authorization, tenant
// isolation, validation, and security negatives.
//
// Run against a running server whose database you can write to:
//   E2E_BASE=http://localhost:5000/api E2E_ORIGIN=http://localhost:3000 \
//   E2E_SA_EMAIL=... E2E_SA_PASSWORD=... node tests/e2e-api.mjs
// Never point this at production data.
import { createRequire } from "module";
const require = createRequire(import.meta.url);

const BASE = process.env.E2E_BASE || "http://localhost:5000/api";
const ORIGIN = process.env.E2E_ORIGIN || "http://localhost:3000";
const testUri = process.env.MONGO_TEST_URI;
if (!testUri) throw new Error("MONGO_TEST_URI is required; E2E tests must use an isolated test database.");
let testDatabaseName;
try { testDatabaseName = new URL(testUri).pathname.replace(/^\//, "").split("/")[0]; }
catch { throw new Error("MONGO_TEST_URI is invalid; E2E tests were not started."); }
if (!/(^|[-_])(test|testing|e2e)([-_]|$)/i.test(testDatabaseName)) {
  throw new Error("MONGO_TEST_URI database name must include test, testing, or e2e; E2E tests were not started.");
}
if (process.env.NODE_ENV !== "test") {
  throw new Error("Set NODE_ENV=test when starting the backend for E2E tests.");
}
const SA_EMAIL = process.env.E2E_SA_EMAIL || "superadmin@towsoth.dev";
const SA_PASSWORD = process.env.E2E_SA_PASSWORD || "SuperAdmin@123";
const RUN = Date.now().toString(36);
const NEW_PW = "Str0ngPass!" + RUN.slice(-4);

// ── tiny harness ───────────────────────────────────────────
const results = [];
const hit = new Set();
let section = "";
const ok = (name, pass, detail = "") => {
  results.push({ section, name, pass, detail });
  if (!pass || process.env.E2E_VERBOSE) console.log(`${pass ? "PASS" : "FAIL"}  [${section}] ${name}${detail ? "  -- " + detail : ""}`);
};
const group = (name) => { section = name; console.log(`\n── ${name}`); };

async function call(method, path, { token, body, cookie, headers = {}, raw } = {}) {
  const h = { Origin: ORIGIN, ...headers };
  if (body !== undefined && raw === undefined) h["Content-Type"] = "application/json";
  if (token) h.Authorization = `Bearer ${token}`;
  if (cookie) h.Cookie = cookie;
  let res;
  try {
    res = await fetch(BASE + path, { method, headers: h, body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) {
    // The server may close the socket early (e.g. rejecting an oversized body).
    hit.add(`${method} ${path.split("?")[0]}`);
    return { status: 0, json: null, data: null, msg: `network error: ${e.cause?.code || e.message}`, setCookie: null, cookie: null, headers: new Headers() };
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  hit.add(`${method} ${path.split("?")[0]}`);
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, json, data: json?.data, msg: json?.message || "", setCookie, cookie: setCookie ? setCookie.split(";")[0] : null, headers: res.headers };
}
const expect = async (name, promise, status, check) => {
  const r = await promise;
  const statusOk = Array.isArray(status) ? status.includes(r.status) : r.status === status;
  let extra = true;
  try { if (statusOk && check) extra = check(r) !== false; } catch (e) { extra = false; r.msg += ` [check threw: ${e.message}]`; }
  ok(name, statusOk && extra, statusOk && extra ? "" : `status ${r.status} ${r.msg}`.trim());
  return r;
};
const login = (email, password) => call("POST", "/auth/login", { body: { email, password } });
const loginWithId = (identifier, password) => call("POST", "/auth/login", { body: { identifier, password } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── test mailbox + direct database access ─────────────────
// When NODE_ENV=test and TEST_MAIL_LOG is set, the backend appends every
// outgoing email to that file instead of sending it (utils/emailService).
// The suite follows the real invitation/reset links from those messages, the
// same way the recipient would, without any test-only API surface.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Admin = require("../models/Admin");
const Institution = require("../models/Institution");
const Student = require("../models/Student");

const MAIL_LOG = process.env.TEST_MAIL_LOG;
if (!MAIL_LOG) throw new Error("TEST_MAIL_LOG is required; set it to a writable file outside version control.");
const BACKEND_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..");
const mailTo = (to) => fs.readFileSync(MAIL_LOG, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).filter((m) => m.to === to);
const linkTokenFrom = (to, kind) => {
  const messages = mailTo(to);
  for (let i = messages.length - 1; i >= 0; i--) {
    const match = messages[i].html.match(new RegExp(`\\/${kind}\\/([a-f0-9]{64})`, "i"));
    if (match) return match[1];
  }
  return null;
};
const activateAdmin = async (email, password = NEW_PW) => {
  const token = linkTokenFrom(email, "activate");
  if (!token) throw new Error(`no activation email for ${email}`);
  const r = await call("POST", `/auth/activate/${token}`, { body: { password } });
  if (r.status !== 200) throw new Error(`activate ${email} -> ${r.status} ${r.msg}`);
  return token;
};

// Logs in with a temporary password and completes the forced change.
async function activate(email, tempPassword) {
  const l = await login(email, tempPassword);
  if (l.status !== 200) throw new Error(`login ${email} -> ${l.status} ${l.msg}`);
  const cp = await call("POST", "/auth/change-password", { token: l.data.accessToken, body: { currentPassword: tempPassword, newPassword: NEW_PW } });
  if (cp.status !== 200) throw new Error(`change-password ${email} -> ${cp.status} ${cp.msg}`);
  return { token: cp.data.accessToken, cookie: cp.cookie, user: l.data.user };
}

async function main() {
  // Fresh mailbox and a direct connection for manipulating expiry times.
  fs.writeFileSync(MAIL_LOG, "");
  await mongoose.connect(testUri);

  // ══ AUTH ═════════════════════════════════════════════════
  group("Auth");
  await expect("health", call("GET", "/health"), 200, (r) => r.json.database === "up");
  await expect("unknown route → 404", call("GET", "/nope"), 404);
  const sa = await expect("super admin login", login(SA_EMAIL, SA_PASSWORD), 200, (r) => r.data.role === "super_admin" && !!r.cookie);
  const SA = sa.data.accessToken;
  await expect("login email is case-insensitive", login(SA_EMAIL.toUpperCase(), SA_PASSWORD), 200);
  const GENERIC_LOGIN = "Invalid email or User ID or password.";
  await expect("wrong password → 401 generic", login(SA_EMAIL, "wrong-password-1"), 401, (r) => r.msg === GENERIC_LOGIN);
  await expect("unknown email → 401 same message", login(`nobody.${RUN}@x.dev`, "whatever1"), 401, (r) => r.msg === GENERIC_LOGIN);
  // The same field accepts an institution user ID, so a non-email string is a
  // lookup that simply matches nothing — not a format error.
  await expect("unknown user ID → 401 same message", loginWithId("TOW-ZZZ-ADM-999", "whatever1"), 401, (r) => r.msg === GENERIC_LOGIN);
  await expect("oversized identifier → 400", loginWithId("x".repeat(255), "whatever1"), 400);
  await expect("NoSQL operator in login body rejected", call("POST", "/auth/login", { body: { email: { $ne: null }, password: { $ne: null } } }), 400);
  const conc = await Promise.all([login(SA_EMAIL, SA_PASSWORD), login(SA_EMAIL, SA_PASSWORD), login(SA_EMAIL, SA_PASSWORD)]);
  ok("3 concurrent logins all succeed (no duplicate-token 500)", conc.every((r) => r.status === 200), conc.map((r) => r.status).join(","));
  await expect("GET /auth/me", call("GET", "/auth/me", { token: SA }), 200, (r) => r.data.user.email === SA_EMAIL && r.data.role === "super_admin");
  await expect("GET /auth/me without token → 401", call("GET", "/auth/me"), 401);
  await expect("garbage bearer token → 401", call("GET", "/auth/me", { token: "abc.def.ghi" }), 401);
  const rf1 = await expect("refresh rotates cookie", call("POST", "/auth/refresh", { cookie: sa.cookie }), 200, (r) => !!r.cookie && r.cookie !== sa.cookie && r.data.userId);
  await expect("rotated token reused within grace → 200 (multi-tab safe)", call("POST", "/auth/refresh", { cookie: sa.cookie }), 200, (r) => !r.setCookie || !r.cookie?.startsWith("refreshToken=ey"));
  await expect("refresh without cookie → 401", call("POST", "/auth/refresh"), 401);
  await expect("refresh with forged cookie → 401", call("POST", "/auth/refresh", { cookie: "refreshToken=forged.token.value" }), 401);
  const lo = await login(SA_EMAIL, SA_PASSWORD);
  await expect("logout", call("POST", "/auth/logout", { cookie: lo.cookie }), 200);
  await expect("refresh after logout → 401", call("POST", "/auth/refresh", { cookie: lo.cookie }), 401);
  await expect("CORS: unknown origin rejected", call("GET", "/health", { headers: { Origin: "https://testing-towsoth-evil.vercel.app" } }), 403);
  await expect("malformed JSON → 400", call("POST", "/auth/login", { raw: "{bad json", headers: { "Content-Type": "application/json" } }), 400);
  await expect("oversized body → 413", call("POST", "/auth/login", { raw: JSON.stringify({ email: "a@b.cd", password: "x".repeat(1_200_000) }), headers: { "Content-Type": "application/json" } }), [413, 0]);
  const errLeak = await call("POST", "/auth/login", { body: { email: "a@b.cd", password: "x".repeat(200) } });
  ok("error responses never leak internals", !/E11000|collection|index:|stack|at \w+ \(/.test(JSON.stringify(errLeak.json)));

  // ══ SUPER ADMIN — institutions ═══════════════════════════
  group("Super Admin: institutions & plans");
  let plans = (await expect("GET plans", call("GET", "/super-admin/plans", { token: SA }), 200)).data.plans;
  if (!plans.length) {
    // The suite must work on a fresh, empty test database — create the tiers
    // it relies on instead of assuming a seeded environment.
    await call("POST", "/super-admin/plans", { token: SA, body: { name: "Starter", tier: "starter", price: 0, userLimit: 100, storageLimit: 5, features: [] } });
    await call("POST", "/super-admin/plans", { token: SA, body: { name: "Pro", tier: "pro", price: 49, userLimit: 1000, storageLimit: 50, features: ["attendance"] } });
    plans = (await call("GET", "/super-admin/plans", { token: SA })).data.plans;
    ok("plans bootstrapped on an empty database", plans.length >= 2, plans.map((p) => p.tier).join(","));
  }
  const pro = plans.find((p) => p.tier === "pro") || plans[0];
  const mkInst = (tag, extra = {}) => call("POST", "/super-admin/institutions", { token: SA, body: {
    name: `E2E ${tag} ${RUN}`, type: "College", country: "India", planId: pro._id, adminName: `Admin ${tag}`,
    adminEmail: `admin.${tag.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${RUN}@e2e.dev`, featuresEnabled: ["attendance", "timetable"], ...extra } });
  const iA = await expect("create institution A with a plan", mkInst("A"), 201, (r) => r.data.institution.plan === pro.tier && /^TOW-[A-Z0-9]{2,6}-ADM-\d{3}$/.test(r.data.admin.userId) && r.data.admin.activationStatus === "pending");
  const iB = await expect("create institution B", mkInst("B"), 201);
  await expect("duplicate institution name → 409", mkInst("A"), 409);
  const dupEmail = await call("POST", "/super-admin/institutions", { token: SA, body: { name: `E2E Orphan ${RUN}`, adminName: "x", adminEmail: iA.data.admin.email } });
  ok("duplicate admin email → 409", dupEmail.status === 409, `status ${dupEmail.status}`);
  await expect("invalid admin email → 400", call("POST", "/super-admin/institutions", { token: SA, body: { name: `E2E Bad ${RUN}`, adminName: "x", adminEmail: "nope" } }), 400);
  await expect("unknown feature → 400", mkInst("C", { featuresEnabled: ["hack"] }), 400);
  await expect("missing fields → 400", call("POST", "/super-admin/institutions", { token: SA, body: {} }), 400);
  const iT = await expect("any kind of provider: type is case-insensitive (coaching institute)", call("POST", "/super-admin/institutions", { token: SA, body: { name: `E2E Coaching ${RUN}`, type: "coaching institute", adminName: "Coach", adminEmail: `admin.coach.${RUN}@e2e.dev` } }), 201, (r) => r.data.institution.type === "Coaching Institute");
  await expect("unknown institution type → 400 listing valid types", call("POST", "/super-admin/institutions", { token: SA, body: { name: `E2E Bad Type ${RUN}`, type: "spaceship", adminName: "x", adminEmail: `bad.type.${RUN}@e2e.dev` } }), 400, (r) => r.msg.includes("Online Academy") && r.msg.includes("Tutoring Centre"));
  await expect("non-text institution name → 400 (not 500)", call("POST", "/super-admin/institutions", { token: SA, body: { name: 123, adminName: "x", adminEmail: `num.${RUN}@e2e.dev` } }), 400);
  await expect("update type is normalised (online academy)", call("PUT", `/super-admin/institutions/${iT.data.institution._id}`, { token: SA, body: { type: "online academy" } }), 200, (r) => r.data.institution.type === "Online Academy");
  await expect("update type unknown → 400", call("PUT", `/super-admin/institutions/${iT.data.institution._id}`, { token: SA, body: { type: "castle" } }), 400);
  const list = await expect("GET institutions", call("GET", "/super-admin/institutions", { token: SA }), 200);
  ok("rejected creations left no orphan institution", !list.data.institutions.some((i) => i.name === `E2E Orphan ${RUN}` || i.name === `E2E C ${RUN}`));
  const A_ID = iA.data.institution._id, B_ID = iB.data.institution._id;
  await expect("GET institution by id", call("GET", `/super-admin/institutions/${A_ID}`, { token: SA }), 200);
  await expect("GET institution malformed id → 400", call("GET", "/super-admin/institutions/not-an-id", { token: SA }), 400);
  await expect("GET institution unknown id → 404", call("GET", "/super-admin/institutions/000000000000000000000000", { token: SA }), 404);
  await expect("update institution ignores status/plan fields", call("PUT", `/super-admin/institutions/${A_ID}`, { token: SA, body: { tagline: "Learn well", status: "archived", plan: "enterprise" } }), 200, (r) => r.data.institution.status === "active" && r.data.institution.plan === pro.tier && r.data.institution.tagline === "Learn well");
  const starter = plans.find((p) => p.tier === "starter") || plans[0];
  await expect("change plan", call("PATCH", `/super-admin/institutions/${B_ID}/plan`, { token: SA, body: { planId: starter._id } }), 200, (r) => r.data.institution.plan === starter.tier);
  await expect("change plan without planId → 400", call("PATCH", `/super-admin/institutions/${B_ID}/plan`, { token: SA, body: {} }), 400);
  await expect("toggle feature on", call("PATCH", `/super-admin/institutions/${A_ID}/feature`, { token: SA, body: { feature: "ai-scoring" } }), 200, (r) => r.data.institution.featuresEnabled.includes("ai-scoring"));
  await expect("toggle feature off", call("PATCH", `/super-admin/institutions/${A_ID}/feature`, { token: SA, body: { feature: "ai-scoring" } }), 200, (r) => !r.data.institution.featuresEnabled.includes("ai-scoring"));
  await expect("toggle unknown feature → 400", call("PATCH", `/super-admin/institutions/${A_ID}/feature`, { token: SA, body: { feature: "x" } }), 400);
  await expect("invalid status → 400", call("PATCH", `/super-admin/institutions/${A_ID}/status`, { token: SA, body: { status: "gone" } }), 400);
  const newPlan = await expect("create plan", call("POST", "/super-admin/plans", { token: SA, body: { name: `E2E Plan ${RUN}`, tier: "pro", price: 10, userLimit: 100, storageLimit: 100, features: ["x"] } }), 201);
  await expect("create plan negative price → 400", call("POST", "/super-admin/plans", { token: SA, body: { name: "Bad", tier: "pro", price: -5 } }), 400);
  await expect("create plan bad tier → 400", call("POST", "/super-admin/plans", { token: SA, body: { name: "Bad", tier: "ultra", price: 1 } }), 400);
  await expect("update plan", call("PUT", `/super-admin/plans/${newPlan.data.plan._id}`, { token: SA, body: { price: 12, _id: "ignored" } }), 200, (r) => r.data.plan.price === 12);
  await expect("update plan unknown → 404", call("PUT", "/super-admin/plans/000000000000000000000000", { token: SA, body: { price: 1 } }), 404);
  ok("plans carry a string id (UI selects by it)", plans.every((p) => typeof p.id === "string" && p.id === p._id), plans.map((p) => p.id).join(","));
  await expect("plan features trimmed + de-duplicated", call("PUT", `/super-admin/plans/${newPlan.data.plan.id}`, { token: SA, body: { features: ["Attendance", "attendance", " Attendance ", "", "Reports"] } }), 200, (r) => JSON.stringify(r.data.plan.features) === JSON.stringify(["Attendance", "Reports"]));
  await expect("plan feature must be text → 400", call("PUT", `/super-admin/plans/${newPlan.data.plan.id}`, { token: SA, body: { features: [{ $gt: "" }] } }), 400);
  await expect("plan name must be text → 400", call("POST", "/super-admin/plans", { token: SA, body: { name: 123, tier: "pro", price: 1 } }), 400);

  // ══ INSTITUTION ADMIN IDENTITY & ACTIVATION ═══════════════
  group("Institution admin identity & activation");
  const userA = iA.data.admin.userId;
  ok("institution user ID follows TOW-<ABBR>-ADM-001", /^TOW-[A-Z0-9]{2,6}-ADM-\d{3}$/.test(String(userA)), String(userA));
  ok("login URL is the branded institution route", iA.data.admin.loginUrl.endsWith(`/login/${iA.data.institution.slug}`), iA.data.admin.loginUrl);
  ok("creation response never exposes a password", !/password/i.test(JSON.stringify(iA.data)), JSON.stringify(iA.data).slice(0, 200));
  const pub = await expect("public institution branding by slug", call("GET", `/public/institutions/${iA.data.institution.slug}`), 200, (r) => r.data.institution.name.length > 0 && !("status" in r.data.institution));
  ok("public branding carries no tenant internals", !/adminEmail|"plan"|institutionUserId/i.test(JSON.stringify(pub.data)));
  await expect("unknown branding slug → 404", call("GET", "/public/institutions/no-such-institution-e2e"), 404);

  // A pending administrator is created inactive and cannot sign in at all.
  const iC = await mkInst("C");
  const pendingPw = "PendingPass1";
  await Admin.updateOne({ email: iC.data.admin.email }, { $set: { password: bcrypt.hashSync(pendingPw, 10) } });
  await expect("pending administrator cannot sign in → 403", login(iC.data.admin.email, pendingPw), 403, (r) => /Activate/i.test(r.msg));
  await expect("pending administrator cannot sign in with its user ID", loginWithId(iC.data.admin.userId, pendingPw), 403);
  const pendingDetail = await call("GET", `/super-admin/institutions/${iC.data.institution._id}`, { token: SA });
  ok("institution detail shows the primary admin as pending/inactive", pendingDetail.data?.primaryAdmin?.activationStatus === "pending" && pendingDetail.data.primaryAdmin.isActive === false);

  const activationTokenA = await activateAdmin(iA.data.admin.email);
  await activateAdmin(iB.data.admin.email);
  await expect("activation link is single-use", call("POST", `/auth/activate/${activationTokenA}`, { body: { password: NEW_PW } }), 400);
  await expect("login with the institution user ID", loginWithId(userA, NEW_PW), 200, (r) => r.data.user.institutionUserId === userA && r.data.user.institutionSlug === iA.data.institution.slug && r.data.user.institutionName === `E2E A ${RUN}`);
  await expect("login with the email is case-insensitive", login(iA.data.admin.email.toUpperCase(), NEW_PW), 200);
  await expect("login with a wrong password → 401", login(iA.data.admin.email, "WrongPass1"), 401);
  const adminA = await login(iA.data.admin.email, NEW_PW);
  await expect("activated admin reaches its own data", call("GET", "/admin/data/students", { token: adminA.data.accessToken }), 200);
  await expect("admin login has no forced password change", login(iA.data.admin.email, NEW_PW), 200, (r) => r.data.user.mustChangePassword === false);

  // Failure modes on throwaway institutions.
  const iD = await mkInst("D");
  const tokenD = linkTokenFrom(iD.data.admin.email, "activate");
  await expect("activation with a malformed token → 400", call("POST", "/auth/activate/not-a-token", { body: { password: NEW_PW } }), 400);
  await expect("activation with an unknown token → 400", call("POST", `/auth/activate/${"a".repeat(64)}`, { body: { password: NEW_PW } }), 400);
  await expect("activation rejects a weak password", call("POST", `/auth/activate/${tokenD}`, { body: { password: "short" } }), 400);
  await Admin.updateOne({ email: iD.data.admin.email }, { $set: { activationTokenExpiresAt: new Date(Date.now() - 1000) } });
  await expect("expired activation link → 400", call("POST", `/auth/activate/${tokenD}`, { body: { password: NEW_PW } }), 400);
  const iD2 = await mkInst("D Astra");
  const tokenD2 = linkTokenFrom(iD2.data.admin.email, "activate");
  await expect("a rejected password does not burn the activation link", call("POST", `/auth/activate/${tokenD2}`, { body: { password: "onlyletters" } }), 400);
  await expect("the same link still activates afterwards", call("POST", `/auth/activate/${tokenD2}`, { body: { password: NEW_PW } }), 200);

  // Tenant-ID uniqueness under concurrent creation (same abbreviation).
  const [concA, concB] = await Promise.all([mkInst("Concurrent Alpha"), mkInst("Concurrent Astra")]);
  ok("concurrent institution creation both succeed", concA.status === 201 && concB.status === 201, `${concA.status}/${concB.status}`);
  ok("concurrent creation generates distinct user IDs", concA.data?.admin?.userId && concB.data?.admin?.userId && concA.data.admin.userId !== concB.data.admin.userId, `${concA.data?.admin?.userId} vs ${concB.data?.admin?.userId}`);
  const slugDup = await expect("a colliding slug is suffixed, not rejected", call("POST", "/super-admin/institutions", { token: SA, body: { name: `E2E A ${RUN}.`, adminName: "Dup Slug", adminEmail: `dup.slug.${RUN}@e2e.dev` } }), 201, (r) => r.data.institution.slug !== iA.data.institution.slug && r.data.institution.slug.endsWith("-1"));
  ok("both institutions keep unique slugs", slugDup.data.institution.slug !== iA.data.institution.slug);

  // Existing institutions created before slugs existed are migrated safely.
  const legacyName = `E2E Legacy College ${RUN}`;
  const legacyExpected = legacyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  const legacy = await Institution.create({ name: legacyName, type: "College", status: "active" });
  ok("legacy institution starts without a slug", !legacy.slug);
  await expect("legacy institution has no branded login yet", call("GET", `/public/institutions/${legacyExpected}`), 404);
  const migrate = () => execFileSync(process.execPath, ["scripts/backfill-institution-slugs.js", "--apply"], { cwd: BACKEND_ROOT, env: { ...process.env, MONGO_URI: testUri, NODE_ENV: "development" }, stdio: "pipe" });
  migrate();
  const migrated = await Institution.findById(legacy._id).lean();
  ok("migration assigns a URL-safe slug", /^[a-z0-9]+(-[a-z0-9]+)*$/.test(migrated.slug || ""), migrated.slug);
  await expect("migrated institution serves its branding", call("GET", `/public/institutions/${migrated.slug}`), 200, (r) => r.data.institution.legalName === legacyName);
  migrate();
  ok("migration is idempotent", (await Institution.findById(legacy._id).lean()).slug === migrated.slug);

  // ══ PASSWORD RECOVERY ════════════════════════════════════
  group("Institution admin password recovery");
  const RESET_PW = "ResetPass1" + RUN.slice(-4);
  const iE = await mkInst("E Recovery");
  await activateAdmin(iE.data.admin.email);
  const recoverySession = await login(iE.data.admin.email, NEW_PW);
  const forgotExisting = await call("POST", "/auth/forgot-password", { body: { identifier: iE.data.admin.email } });
  const forgotMissing = await call("POST", "/auth/forgot-password", { body: { identifier: `ghost.${RUN}@e2e.dev` } });
  ok("forgot-password is identical for existing and unknown accounts", forgotExisting.status === 200 && forgotMissing.status === 200 && JSON.stringify(forgotExisting.json) === JSON.stringify(forgotMissing.json), `${JSON.stringify(forgotExisting.json)} vs ${JSON.stringify(forgotMissing.json)}`);
  ok("forgot-password reveals nothing about delivery or existence", !/delivered|token|userId|"email"/i.test(JSON.stringify(forgotExisting.json)) && Object.keys(forgotExisting.json.data ?? {}).length === 0, JSON.stringify(forgotExisting.json));
  const resetTokenE = linkTokenFrom(iE.data.admin.email, "reset-password");
  ok("reset email contains a single-use link", !!resetTokenE);
  await expect("malformed reset token → 400", call("POST", "/auth/reset-password/zzz", { body: { password: RESET_PW } }), 400);
  await expect("weak reset password → 400", call("POST", `/auth/reset-password/${resetTokenE}`, { body: { password: "weak" } }), 400);
  await expect("reset the password", call("POST", `/auth/reset-password/${resetTokenE}`, { body: { password: RESET_PW } }), 200);
  await expect("reset link is single-use", call("POST", `/auth/reset-password/${resetTokenE}`, { body: { password: RESET_PW } }), 400);
  await expect("access token from before the reset is rejected", call("GET", "/auth/me", { token: recoverySession.data.accessToken }), 401);
  await expect("refresh cookie from before the reset is rejected", call("POST", "/auth/refresh", { cookie: recoverySession.cookie }), 401);
  await expect("login with the reset password", login(iE.data.admin.email, RESET_PW), 200);
  await expect("the previous password no longer works", login(iE.data.admin.email, NEW_PW), 401);

  // Expiry, and recovery by institution user ID.
  await call("POST", "/auth/forgot-password", { body: { identifier: iE.data.admin.email } });
  const expiredResetToken = linkTokenFrom(iE.data.admin.email, "reset-password");
  await Admin.updateOne({ email: iE.data.admin.email }, { $set: { passwordResetTokenExpiresAt: new Date(Date.now() - 1000) } });
  await expect("expired reset link → 400", call("POST", `/auth/reset-password/${expiredResetToken}`, { body: { password: RESET_PW } }), 400);
  const beforeIdRequest = mailTo(iE.data.admin.email).filter((m) => /reset-password/.test(m.html)).length;
  await expect("recovery accepts the institution user ID", call("POST", "/auth/forgot-password", { body: { identifier: iE.data.admin.userId } }), 200);
  const afterIdRequest = mailTo(iE.data.admin.email).filter((m) => /reset-password/.test(m.html)).length;
  ok("recovery by user ID sends a fresh link", afterIdRequest === beforeIdRequest + 1);

  // A pending invitation is not a usable account, so it must never receive a
  // self-service reset link (that would bypass activation entirely).
  const iG = await mkInst("G Pending Recovery");
  const pendingResetsBefore = mailTo(iG.data.admin.email).filter((m) => /reset-password/.test(m.html)).length;
  await expect("pending account recovery request is accepted generically", call("POST", "/auth/forgot-password", { body: { identifier: iG.data.admin.email } }), 200);
  const pendingResetsAfter = mailTo(iG.data.admin.email).filter((m) => /reset-password/.test(m.html)).length;
  ok("pending account receives no reset link", pendingResetsAfter === pendingResetsBefore, `${pendingResetsBefore} → ${pendingResetsAfter}`);

  // ══ SUPER ADMIN — PRIMARY ADMIN CONTROLS ═════════════════
  group("Super Admin: primary administrator controls");
  const iF = await mkInst("F Controls");
  const F_ID = iF.data.institution._id;
  await expect("institution admin cannot resend invitations", call("POST", `/super-admin/institutions/${F_ID}/admin/resend-invitation`, { token: adminA.data.accessToken }), 403);
  const detailF = await expect("institution detail exposes the primary admin", call("GET", `/super-admin/institutions/${F_ID}`, { token: SA }), 200, (r) => r.data.primaryAdmin?.institutionUserId === iF.data.admin.userId && r.data.primaryAdmin.activationStatus === "pending");
  ok("institution detail shows activation status", detailF.data.primaryAdmin.isActive === false);
  const firstTokenF = linkTokenFrom(iF.data.admin.email, "activate");
  await expect("resend the invitation", call("POST", `/super-admin/institutions/${F_ID}/admin/resend-invitation`, { token: SA }), 200, (r) => r.data.userId === iF.data.admin.userId);
  await expect("resending invalidates the previous link", call("POST", `/auth/activate/${firstTokenF}`, { body: { password: NEW_PW } }), 400);
  await activateAdmin(iF.data.admin.email);
  await expect("resend after activation → 409", call("POST", `/super-admin/institutions/${F_ID}/admin/resend-invitation`, { token: SA }), 409);
  const fSession = await login(iF.data.admin.email, NEW_PW);
  await expect("reset activation", call("POST", `/super-admin/institutions/${F_ID}/admin/reset-activation`, { token: SA }), 200);
  // Deactivation is checked before token age, so the old token is refused as
  // a deactivated account rather than an expired session — either way it is dead.
  await expect("reset activation ends the existing session", call("GET", "/auth/me", { token: fSession.data.accessToken }), [401, 403]);
  await expect("reset activation blocks refresh", call("POST", "/auth/refresh", { cookie: fSession.cookie }), 401);
  await expect("administrator is pending again after reset", login(iF.data.admin.email, NEW_PW), 403);
  await activateAdmin(iF.data.admin.email);

  await expect("replace the primary administrator", call("POST", `/super-admin/institutions/${F_ID}/admin/replace`, { token: SA, body: { name: "Replacement Admin", email: `admin.replaced.${RUN}@e2e.dev` } }), 201, (r) => /^TOW-[A-Z0-9]{2,6}-ADM-\d{3}$/.test(r.data.admin.userId));
  await expect("the previous administrator is locked out", login(iF.data.admin.email, NEW_PW), 403);
  const oldAdminResetsBefore = mailTo(iF.data.admin.email).filter((m) => /reset-password/.test(m.html)).length;
  await call("POST", "/auth/forgot-password", { body: { identifier: iF.data.admin.email } });
  ok(
    "a deactivated administrator cannot self-recover",
    mailTo(iF.data.admin.email).filter((m) => /reset-password/.test(m.html)).length === oldAdminResetsBefore
  );
  const replacedAdmin = await Admin.findOne({ email: `admin.replaced.${RUN}@e2e.dev` }).lean();
  await expect("the new administrator starts pending", login(replacedAdmin.email, "anything1"), 401);
  const detailAfterReplace = await call("GET", `/super-admin/institutions/${F_ID}`, { token: SA });
  ok("institution detail follows the new primary admin", detailAfterReplace.data.primaryAdmin.email === replacedAdmin.email && detailAfterReplace.data.primaryAdmin.isActive === false);
  ok("institution contact email follows the new primary admin", detailAfterReplace.data.institution.adminEmail === replacedAdmin.email);
  await expect("replace with an invalid email → 400", call("POST", `/super-admin/institutions/${F_ID}/admin/replace`, { token: SA, body: { name: "x", email: "nope" } }), 400);
  await activateAdmin(replacedAdmin.email);
  await expect("the replacement administrator can sign in", loginWithId(replacedAdmin.institutionUserId, NEW_PW), 200);
  await expect("replace on an unknown institution → 404", call("POST", "/super-admin/institutions/000000000000000000000000/admin/replace", { token: SA, body: { name: "x", email: `x.${RUN}@e2e.dev` } }), 404);

  const AA = adminA.data.accessToken, AB = (await login(iB.data.admin.email, NEW_PW)).data.accessToken;

  // ══ INSTITUTION PROFILE & ACADEMIC POLICY ═══════════════
  group("Institution profile & academic policy");
  await expect("admin reads its own template and policy", call("GET", "/institution/profile", { token: AA }), 200, (r) =>
    r.data.template.id === "college" && r.data.template.terms.term === "Semester" &&
    r.data.academicPolicy.gradingScale === "cgpa10" && r.data.academicPolicy.passPercentage === 40 &&
    Array.isArray(r.data.gradingScales) && r.data.gradingScales.length === 3 &&
    r.data.gradingScales.some((s) => s.id === "percentage" && Array.isArray(s.bands)));
  await expect("the other institution keeps its own defaults", call("GET", "/institution/profile", { token: AB }), 200, (r) => r.data.academicPolicy.passPercentage === 40);
  await expect("unknown grading scale → 400", call("PUT", "/admin/institution/academic-policy", { token: AA, body: { gradingScale: "stars" } }), 400);
  await expect("out-of-range pass mark → 400", call("PUT", "/admin/institution/academic-policy", { token: AA, body: { passPercentage: 101 } }), 400);
  await expect("fractional attendance minimum → 400", call("PUT", "/admin/institution/academic-policy", { token: AA, body: { attendanceMinimum: 75.5 } }), 400);
  await expect("non-boolean rankings flag → 400", call("PUT", "/admin/institution/academic-policy", { token: AA, body: { showRankings: "yes" } }), 400);
  await expect("empty policy update → 400", call("PUT", "/admin/institution/academic-policy", { token: AA, body: {} }), 400);
  await expect("update the academic policy", call("PUT", "/admin/institution/academic-policy", { token: AA, body: { passPercentage: 45, attendanceMinimum: 70, showRankings: false } }), 200, (r) =>
    r.data.academicPolicy.passPercentage === 45 && r.data.academicPolicy.attendanceMinimum === 70 && r.data.academicPolicy.showRankings === false && r.data.template.features.leaderboard === false);
  await expect("the policy is applied for the institution", call("GET", "/institution/profile", { token: AA }), 200, (r) => r.data.academicPolicy.passPercentage === 45 && r.data.academicPolicy.showRankings === false);
  await expect("policy changes do not leak to another institution", call("GET", "/institution/profile", { token: AB }), 200, (r) => r.data.academicPolicy.passPercentage === 40 && r.data.academicPolicy.showRankings === true);
  await expect("policy change is audit-logged", call("GET", "/super-admin/audit-logs?limit=100", { token: SA }), 200, (r) => r.data.logs.some((l) => l.action === "institution.academic_policy_updated"));
  await call("PUT", "/admin/institution/academic-policy", { token: AA, body: { passPercentage: 40, attendanceMinimum: 75, showRankings: true } });

  // ══ ADMIN — academic structure ═══════════════════════════
  group("Admin: streams / batches / subjects");
  const sA = await expect("create stream", call("POST", "/admin/streams", { token: AA, body: { name: "Science", code: `SCI${RUN}`, programType: "UG", duration: 4 } }), 201);
  await expect("create stream missing code → 400", call("POST", "/admin/streams", { token: AA, body: { name: "x" } }), 400);
  await expect("create stream with another template's level → 400", call("POST", "/admin/streams", { token: AA, body: { name: "x", code: "Y", programType: "Tuition" } }), 400);
  const sB = await call("POST", "/admin/streams", { token: AB, body: { name: "Arts", code: `ART${RUN}` } });
  const STREAM_A = sA.data.stream.id, STREAM_B = sB.data.stream.id;
  await expect("update stream (institutionId ignored)", call("PUT", `/admin/streams/${STREAM_A}`, { token: AA, body: { duration: 3, institutionId: B_ID } }), 200, (r) => r.data.stream.duration === 3 && r.data.stream.institutionId === A_ID);
  await expect("update other institute's stream → 403", call("PUT", `/admin/streams/${STREAM_B}`, { token: AA, body: { name: "x" } }), 403);
  const bA = await expect("create batch", call("POST", "/admin/batches", { token: AA, body: { name: "Sci 2026 A", streamId: STREAM_A, academicYear: "2026-27" } }), 201);
  const bA2 = await call("POST", "/admin/batches", { token: AA, body: { name: "Sci 2026 B", streamId: STREAM_A, academicYear: "2026-27" } });
  await expect("create batch with unknown stream → 400", call("POST", "/admin/batches", { token: AA, body: { name: "x", streamId: "000000000000000000000000" } }), 400);
  await expect("create batch in other institute's stream → 403", call("POST", "/admin/batches", { token: AA, body: { name: "x", streamId: STREAM_B } }), 403);
  const bB = await call("POST", "/admin/batches", { token: AB, body: { name: "Arts 2026", streamId: STREAM_B, academicYear: "2026-27" } });
  const BATCH_A = bA.data.batch.id, BATCH_A2 = bA2.data.batch.id, BATCH_B = bB.data.batch.id;
  await expect("update batch", call("PUT", `/admin/batches/${BATCH_A2}`, { token: AA, body: { capacity: 40 } }), 200, (r) => r.data.batch.capacity === 40);
  await expect("move batch to other institute's stream → 403", call("PUT", `/admin/batches/${BATCH_A2}`, { token: AA, body: { streamId: STREAM_B } }), 403);
  await expect("delete stream with batches → 409", call("DELETE", `/admin/streams/${STREAM_A}`, { token: AA }), 409);
  const subA = await expect("create subject", call("POST", "/admin/subjects", { token: AA, body: { name: "Physics", code: "PHY", streamId: STREAM_A, batchId: BATCH_A, credits: 4 } }), 201);
  const subA2 = await call("POST", "/admin/subjects", { token: AA, body: { name: "Mathematics", code: "MTH", streamId: STREAM_A, batchId: null } });
  await expect("create subject in other institute's batch → 403", call("POST", "/admin/subjects", { token: AA, body: { name: "x", code: "x", batchId: BATCH_B } }), 403);
  const subB = await call("POST", "/admin/subjects", { token: AB, body: { name: "History", code: "HIS", streamId: STREAM_B, batchId: BATCH_B } });
  const SUB_A = subA.data.subject.id, SUB_A2 = subA2.data.subject.id, SUB_B = subB.data.subject.id;
  await expect("update subject", call("PUT", `/admin/subjects/${SUB_A2}`, { token: AA, body: { credits: 5 } }), 200, (r) => r.data.subject.credits === 5);
  await expect("re-point subject to other institute's batch → 403", call("PUT", `/admin/subjects/${SUB_A2}`, { token: AA, body: { batchId: BATCH_B } }), 403);

  // ══ ADMIN — people ═══════════════════════════════════════
  group("Admin: students / faculty / staff");
  const mkStudent = (token, body) => call("POST", "/admin/students", { token, body });
  const st1 = await expect("create student (2-char roll number works)", mkStudent(AA, { name: "Riya Sen", rollNo: "12", email: `riya.${RUN}@e2e.dev`, streamId: STREAM_A, batchId: BATCH_A }), 201, (r) => r.data.credentials.temporaryPassword && r.data.credentials.temporaryPassword !== "12");
  const st2 = await expect("create student without email (generated login)", mkStudent(AA, { name: "Kunal Mehta", rollNo: `K${RUN}`, streamId: STREAM_A, batchId: BATCH_A }), 201, (r) => r.data.student.email.endsWith("@towsoth.dev"));
  const st3 = await mkStudent(AA, { name: "Tara Iyer", rollNo: `T${RUN}`, email: `tara.${RUN}@e2e.dev`, batchId: BATCH_A2 });
  const stB = await mkStudent(AB, { name: "Other Inst Student", rollNo: `O${RUN}`, email: `other.${RUN}@e2e.dev`, batchId: BATCH_B });
  await expect("student with an admin's email → 409", mkStudent(AA, { name: "x", rollNo: `X${RUN}`, email: iA.data.admin.email, batchId: BATCH_A }), 409);
  await expect("duplicate roll in batch → 409", mkStudent(AA, { name: "x", rollNo: "12", email: `dup.${RUN}@e2e.dev`, batchId: BATCH_A }), 409);
  await expect("invalid email → 400", mkStudent(AA, { name: "x", rollNo: "Z1", email: "bad", batchId: BATCH_A }), 400);
  await expect("missing batch → 400", mkStudent(AA, { name: "x", rollNo: "Z2" }), 400);
  await expect("student in other institute's batch → 403", mkStudent(AA, { name: "x", rollNo: "Z3", batchId: BATCH_B }), 403);
  const S1 = st1.data.student.id, S2 = st2.data.student.id, S3 = st3.data.student.id, SB = stB.data.student.id;
  ok("stream derived from batch", st1.data.student.streamId === STREAM_A);
  await expect("update student", call("PUT", `/admin/students/${S2}`, { token: AA, body: { phone: "9999999999" } }), 200, (r) => r.data.student.phone === "9999999999");
  await expect("update student cannot change institutionId/role/password", call("PUT", `/admin/students/${S2}`, { token: AA, body: { institutionId: B_ID, role: "admin", password: "hacked1234", mustChangePassword: false } }), 200, (r) => r.data.student.institutionId === A_ID && r.data.student.role === "student");
  await expect("move student into other institute's batch → 403", call("PUT", `/admin/students/${S2}`, { token: AA, body: { batchId: BATCH_B } }), 403);
  await expect("edit other institute's student → 403", call("PUT", `/admin/students/${SB}`, { token: AA, body: { name: "x" } }), 403);
  await expect("change student email to taken one → 409", call("PUT", `/admin/students/${S2}`, { token: AA, body: { email: `riya.${RUN}@e2e.dev` } }), 409);
  await expect("risk flag on", call("PATCH", `/admin/students/${S1}/risk-flag`, { token: AA, body: { flagged: true } }), 200, (r) => r.data.manualRiskFlag === true);
  await expect("risk flag other institute → 403", call("PATCH", `/admin/students/${SB}/risk-flag`, { token: AA, body: { flagged: true } }), 403);
  await expect("notify faculty with none assigned → 404", call("POST", `/admin/students/${S1}/notify-faculty`, { token: AA }), 404);

  const f1 = await expect("create faculty", call("POST", "/admin/faculty", { token: AA, body: { name: "Dr. Asha Rao", email: `asha.${RUN}@e2e.dev`, department: "Physics", designation: "Professor" } }), 201, (r) => !!r.data.credentials.temporaryPassword);
  const f2 = await call("POST", "/admin/faculty", { token: AA, body: { name: "Mr. Dev Pal", email: `dev.${RUN}@e2e.dev`, department: "Maths", subjectIds: [SUB_A2], batchIds: [BATCH_A] } });
  const fB = await call("POST", "/admin/faculty", { token: AB, body: { name: "Other Faculty", email: `ofac.${RUN}@e2e.dev` } });
  await expect("faculty duplicate email (any role) → 409", call("POST", "/admin/faculty", { token: AA, body: { name: "x", email: `riya.${RUN}@e2e.dev` } }), 409);
  await expect("faculty missing email → 400", call("POST", "/admin/faculty", { token: AA, body: { name: "x" } }), 400);
  const F1 = f1.data.faculty.id, F2 = f2.data.faculty.id, FB = fB.data.faculty.id;
  await expect("update faculty", call("PUT", `/admin/faculty/${F1}`, { token: AA, body: { designation: "Associate Professor", institutionId: B_ID } }), 200, (r) => r.data.faculty.designation === "Associate Professor" && r.data.faculty.institutionId === A_ID);
  await expect("update other institute's faculty → 403", call("PUT", `/admin/faculty/${FB}`, { token: AA, body: { name: "x" } }), 403);

  const staff = await expect("create staff", call("POST", "/admin/staff", { token: AA, body: { name: "Office Clerk", email: `clerk.${RUN}@e2e.dev`, department: "Admin" } }), 201);
  const STAFF = staff.data.staff.id;
  await expect("update staff", call("PUT", `/admin/staff/${STAFF}`, { token: AA, body: { department: "Accounts" } }), 200, (r) => r.data.staff.department === "Accounts");
  await expect("staff performance review", call("POST", `/admin/staff/${STAFF}/performance-reviews`, { token: AA, body: { period: "2026 Q3", productivity: 4, punctuality: 5, teamwork: 4, initiative: 3, comments: "Good" } }), 201, (r) => r.data.review.overallScore === 4);
  await expect("staff review invalid score → 400", call("POST", `/admin/staff/${STAFF}/performance-reviews`, { token: AA, body: { period: "x", productivity: 9, punctuality: 1, teamwork: 1, initiative: 1 } }), 400);
  await expect("staff performance overview", call("GET", "/admin/staff-performance", { token: AA }), 200, (r) => r.data.staff.some((s) => s.id === STAFF && s.hasReview));
  await expect("faculty ratings overview", call("GET", "/admin/faculty-ratings", { token: AA }), 200, (r) => Array.isArray(r.data.faculty));

  // ══ ADMIN — assignments & timetable ══════════════════════
  group("Admin: subject assignments & timetable");
  const asg = await expect("assign faculty to subject/batch", call("POST", "/admin/subject-assignments", { token: AA, body: { subjectId: SUB_A, facultyId: F1, batchId: BATCH_A } }), 201);
  await call("POST", "/admin/subject-assignments", { token: AA, body: { subjectId: SUB_A2, facultyId: F1, batchId: BATCH_A2 } });
  await expect("duplicate assignment → 409", call("POST", "/admin/subject-assignments", { token: AA, body: { subjectId: SUB_A, facultyId: F1, batchId: BATCH_A } }), 409);
  await expect("cross-institute assignment → 403", call("POST", "/admin/subject-assignments", { token: AA, body: { subjectId: SUB_B, facultyId: FB, batchId: BATCH_B } }), 403);
  await call("POST", "/admin/subject-assignments", { token: AB, body: { subjectId: SUB_B, facultyId: FB, batchId: BATCH_B } });
  await expect("createFaculty turned selections into assignments", call("GET", "/admin/data/subject-assignments", { token: AA }), 200, (r) => r.data.subjectAssignments.some((a) => a.facultyId === F2 && a.subjectId === SUB_A2));
  await expect("delete subject with assignments → 409", call("DELETE", `/admin/subjects/${SUB_A}`, { token: AA }), 409);
  const slot = await expect("create time slot", call("POST", "/admin/time-slots", { token: AA, body: { name: "Period 1", startTime: "09:00", endTime: "09:50", order: 1 } }), 201);
  await expect("time slot end before start → 400", call("POST", "/admin/time-slots", { token: AA, body: { name: "x", startTime: "10:00", endTime: "09:00" } }), 400);
  await expect("time slot bad format → 400", call("POST", "/admin/time-slots", { token: AA, body: { name: "x", startTime: "9am", endTime: "10am" } }), 400);
  const SLOT = slot.data.timeSlot.id;
  const tt = await expect("schedule class", call("POST", "/admin/timetable-entries", { token: AA, body: { batchId: BATCH_A, subjectId: SUB_A, facultyId: F1, dayOfWeek: "Monday", timeSlotId: SLOT, room: "101" } }), 201);
  await expect("batch slot clash → 409", call("POST", "/admin/timetable-entries", { token: AA, body: { batchId: BATCH_A, subjectId: SUB_A, facultyId: F1, dayOfWeek: "Monday", timeSlotId: SLOT } }), 409);
  await expect("faculty double-booked → 409", call("POST", "/admin/timetable-entries", { token: AA, body: { batchId: BATCH_A2, subjectId: SUB_A2, facultyId: F1, dayOfWeek: "Monday", timeSlotId: SLOT } }), 409);
  await expect("invalid day → 400", call("POST", "/admin/timetable-entries", { token: AA, body: { batchId: BATCH_A, subjectId: SUB_A, facultyId: F1, dayOfWeek: "Sunday", timeSlotId: SLOT } }), 400);
  await expect("unassigned faculty → 403", call("POST", "/admin/timetable-entries", { token: AA, body: { batchId: BATCH_A, subjectId: SUB_A, facultyId: F2, dayOfWeek: "Tuesday", timeSlotId: SLOT } }), 403);
  await expect("other institute's time slot → 400", call("POST", "/admin/timetable-entries", { token: AB, body: { batchId: BATCH_B, subjectId: SUB_B, facultyId: FB, dayOfWeek: "Monday", timeSlotId: SLOT } }), 400);
  await expect("delete other institute's class → 403", call("DELETE", `/admin/timetable-entries/${tt.data.entry.id}`, { token: AB }), 403);

  // ══ ADMIN — content ══════════════════════════════════════
  group("Admin: content (tenant isolation)");
  const cA = await expect("create content", call("POST", "/admin/content", { token: AA, body: { category: "note", subjectName: "Physics", topic: "Optics", payload: { title: "Optics notes", url: "https://example.com/o.pdf" } } }), 201);
  const cBatch = await call("POST", "/admin/content", { token: AA, body: { category: "note", subjectName: "Physics", payload: { title: "Batch-2 only" }, batchId: BATCH_A2 } });
  const cB = await call("POST", "/admin/content", { token: AB, body: { category: "note", subjectName: "History", payload: { title: "Institute B notes" } } });
  await expect("content for other institute's batch → 403", call("POST", "/admin/content", { token: AA, body: { category: "note", payload: {}, batchId: BATCH_B } }), 403);
  await expect("content missing payload → 400", call("POST", "/admin/content", { token: AA, body: { category: "note" } }), 400);
  await expect("content list excludes other institute", call("GET", "/admin/content", { token: AA }), 200, (r) => r.data.content.some((c) => c.id === cA.data.content.id) && !r.data.content.some((c) => c.id === cB.data.content.id));
  await expect("update own content", call("PUT", `/admin/content/${cA.data.content.id}`, { token: AA, body: { topic: "Wave optics", institutionId: B_ID } }), 200, (r) => r.data.content.topic === "Wave optics" && r.data.content.institutionId === A_ID);
  await expect("update other institute's content → 404", call("PUT", `/admin/content/${cB.data.content.id}`, { token: AA, body: { topic: "x" } }), 404);
  await expect("delete other institute's content → 404", call("DELETE", `/admin/content/${cB.data.content.id}`, { token: AA }), 404);
  const upl = await call("POST", "/admin/content/upload", { token: AA, raw: new FormData() });
  ok("upload with no file → 400", upl.status === 400, `status ${upl.status}`);

  // ══ ADMIN — joining links ════════════════════════════════
  group("Admin: institution branding");
  await expect("update branding", call("PUT", "/admin/institution/branding", { token: AA, body: { primaryColor: "#1E40AF", tagline: "Learn well", watermarkOpacity: 0.1 } }), 200, (r) => r.data.branding.primaryColor === "#1e40af" && r.data.branding.tagline === "Learn well");
  await expect("branding visible to every admin via institution feed", call("GET", "/admin/data/institution", { token: AA }), 200, (r) => JSON.stringify(r.data).includes("#1e40af"));
  await expect("other institute's branding untouched", call("GET", "/admin/data/institution", { token: AB }), 200, (r) => !JSON.stringify(r.data).includes("Learn well"));
  await expect("branding bad colour → 400", call("PUT", "/admin/institution/branding", { token: AA, body: { primaryColor: "red" } }), 400);
  await expect("branding javascript: logo → 400", call("PUT", "/admin/institution/branding", { token: AA, body: { logoUrl: "javascript:alert(1)" } }), 400);
  await expect("branding SVG data logo → 400", call("PUT", "/admin/institution/branding", { token: AA, body: { logoUrl: "data:image/svg+xml;base64,PHN2Zz4=" } }), 400);
  await expect("branding plain-http logo → 400", call("PUT", "/admin/institution/branding", { token: AA, body: { logoUrl: "http://example.com/logo.png" } }), 400);
  await expect("branding opacity out of range → 400", call("PUT", "/admin/institution/branding", { token: AA, body: { watermarkOpacity: 5 } }), 400);
  await expect("branding empty body → 400", call("PUT", "/admin/institution/branding", { token: AA, body: {} }), 400);

  group("Admin: joining links + public enrollment");
  const jl = await expect("create joining link", call("POST", "/admin/joining-links", { token: AA, body: { name: "Nisha Kapoor", rollNo: `J${RUN}`, email: `nisha.${RUN}@e2e.dev`, streamId: STREAM_A, batchId: BATCH_A } }), 201, (r) => r.data.joiningLink.token.length === 64);
  await expect("joining link with mismatched stream/batch → 400", call("POST", "/admin/joining-links", { token: AA, body: { name: "x", rollNo: `J2${RUN}`, streamId: STREAM_A, batchId: BATCH_B } }), [400, 403]);
  await expect("joining link validation (missing name) → 400", call("POST", "/admin/joining-links", { token: AA, body: { rollNo: "1", streamId: STREAM_A, batchId: BATCH_A } }), 400);
  await expect("list joining links (no token hashes)", call("GET", "/admin/joining-links", { token: AA }), 200, (r) => r.data.joiningLinks.length > 0 && !r.data.joiningLinks.some((l) => l.tokenHash));
  await expect("send joining link email", call("POST", `/admin/joining-links/${jl.data.joiningLink.id}/send-email`, { token: AA, body: { token: jl.data.joiningLink.token } }), 200);
  await expect("send email with wrong token → 400", call("POST", `/admin/joining-links/${jl.data.joiningLink.id}/send-email`, { token: AA, body: { token: "x".repeat(64) } }), 400);
  const TOKEN = jl.data.joiningLink.token;
  await expect("public: validate link", call("GET", `/public/join/${TOKEN}`), 200, (r) => r.data.name === "Nisha Kapoor" && r.data.batchName);
  await expect("public: invalid link → 404", call("GET", `/public/join/${"a".repeat(64)}`), 404);
  await expect("public: weak password → 400", call("POST", `/public/join/${TOKEN}`, { body: { password: "123" } }), 400);
  const joined = await expect("public: complete enrollment (auto-login)", call("POST", `/public/join/${TOKEN}`, { body: { password: NEW_PW, phone: "9876543210", gender: "female" } }), 201, (r) => !!r.data.accessToken && !!r.cookie);
  await expect("public: reuse used link → 410", call("POST", `/public/join/${TOKEN}`, { body: { password: NEW_PW } }), 410);
  await expect("joined student can use the app", call("GET", "/student/dashboard", { token: joined.data.accessToken }), 200);
  const jl2 = await call("POST", "/admin/joining-links", { token: AA, body: { name: "Later", rollNo: `L${RUN}`, streamId: STREAM_A, batchId: BATCH_A } });
  await expect("revoke joining link", call("PATCH", `/admin/joining-links/${jl2.data.joiningLink.id}/revoke`, { token: AA }), 200);
  await expect("public: revoked link → 410", call("GET", `/public/join/${jl2.data.joiningLink.token}`), 410);
  await expect("revoke other institute's link → 403", call("PATCH", `/admin/joining-links/${jl.data.joiningLink.id}/revoke`, { token: AB }), 403);

  // ══ FACULTY ══════════════════════════════════════════════
  group("Faculty: subjects, assessments, grading, attendance");
  const fac1 = await activate(`asha.${RUN}@e2e.dev`, f1.data.credentials.temporaryPassword);
  const facB = await activate(`ofac.${RUN}@e2e.dev`, fB.data.credentials.temporaryPassword);
  const FT = fac1.token;
  await expect("my subjects", call("GET", "/faculty/me/subjects", { token: FT }), 200, (r) => r.data.subjects.some((s) => s.subjectId === SUB_A && s.batchId === BATCH_A));
  await expect("my students (own batches only)", call("GET", "/faculty/me/students", { token: FT }), 200, (r) => r.data.students.some((s) => s.id === S1) && !r.data.students.some((s) => s.id === SB));
  const asm = await expect("create assessment", call("POST", "/faculty/assessments", { token: FT, body: { subjectId: SUB_A, batchId: BATCH_A, name: "Unit Test 1", type: "Quiz", totalMarks: 20, weightage: 10, date: "2026-09-20" } }), 201, (r) => r.data.assessment.totalStudents >= 2);
  const ASM = asm.data.assessment.id;
  const bankQuestion = await expect("create published question for test submission", call("POST", "/faculty/questions", { token: FT, body: { subjectId: SUB_A, subjectName: "Physics", topicName: "Refraction", questionText: "Which material bends light?", options: ["Glass", "Air"], correctAnswer: "Glass", status: "Published" } }), 201);
  const BANK_QUESTION_ID = bankQuestion.data.question.id;
  await expect("assessment for unassigned batch → 403", call("POST", "/faculty/assessments", { token: FT, body: { subjectId: SUB_A, batchId: BATCH_B, name: "x", date: "2026-09-20" } }), 403);
  await expect("assessment bad date → 400", call("POST", "/faculty/assessments", { token: FT, body: { subjectId: SUB_A, batchId: BATCH_A, name: "x", date: "20/09/2026" } }), 400);
  await expect("assessment bad type → 400", call("POST", "/faculty/assessments", { token: FT, body: { subjectId: SUB_A, batchId: BATCH_A, name: "x", date: "2026-09-20", type: "Exam" } }), 400);
  await expect("assessment zero marks → 400", call("POST", "/faculty/assessments", { token: FT, body: { subjectId: SUB_A, batchId: BATCH_A, name: "x", date: "2026-09-20", totalMarks: 0 } }), 400);
  await expect("marks out of range rejected before any write", call("POST", `/faculty/assessments/${ASM}/marks`, { token: FT, body: { marks: [{ studentId: S1, marksObtained: 15 }, { studentId: S2, marksObtained: 25 }] } }), 400);
  await expect("no partial write after rejected batch", call("GET", "/faculty/me/assessments", { token: FT }), 200, (r) => r.data.assessments.find((a) => a.id === ASM).submittedCount === 0);
  await expect("marks for student outside batch → 403", call("POST", `/faculty/assessments/${ASM}/marks`, { token: FT, body: { marks: [{ studentId: SB, marksObtained: 10 }] } }), 403);
  await expect("submit marks", call("POST", `/faculty/assessments/${ASM}/marks`, { token: FT, body: { marks: [{ studentId: S1, marksObtained: 17, feedback: "Great work" }, { studentId: S2, marksObtained: 11 }] } }), 200, (r) => r.data.marks.length === 2);
  await expect("re-submit updates (no duplicates)", call("POST", `/faculty/assessments/${ASM}/marks`, { token: FT, body: { marks: [{ studentId: S2, marksObtained: 12 }] } }), 200);
  await expect("my assessments with counts", call("GET", "/faculty/me/assessments", { token: FT }), 200, (r) => r.data.assessments.find((a) => a.id === ASM).submittedCount === 2);
  await expect("other institute faculty can't grade it → 403", call("POST", `/faculty/assessments/${ASM}/marks`, { token: facB.token, body: { marks: [{ studentId: S1, marksObtained: 1 }] } }), 403);
  await expect("attendance roster", call("GET", `/faculty/me/attendance?batchId=${BATCH_A}&subjectId=${SUB_A}&date=2026-09-22`, { token: FT }), 200, (r) => r.data.students.length >= 2);
  await expect("attendance roster without subject → 400", call("GET", `/faculty/me/attendance?batchId=${BATCH_A}&date=2026-09-22`, { token: FT }), 400);
  await expect("attendance roster other batch → 403", call("GET", `/faculty/me/attendance?batchId=${BATCH_B}&subjectId=${SUB_A}&date=2026-09-22`, { token: FT }), 403);
  await expect("attendance invalid status → 400", call("POST", "/faculty/attendance", { token: FT, body: { batchId: BATCH_A, subjectId: SUB_A, date: "2026-09-22", records: [{ studentId: S1, status: "Sleeping" }] } }), 400);
  await expect("attendance future date → 400", call("POST", "/faculty/attendance", { token: FT, body: { batchId: BATCH_A, subjectId: SUB_A, date: "2099-01-01", records: [{ studentId: S1, status: "Present" }] } }), 400);
  for (const [i, d] of ["2026-09-15", "2026-09-16", "2026-09-17", "2026-09-18", "2026-09-22"].entries()) {
    await call("POST", "/faculty/attendance", { token: FT, body: { batchId: BATCH_A, subjectId: SUB_A, date: d, records: [{ studentId: S1, status: "Present" }, { studentId: S2, status: i === 0 ? "Present" : "Absent" }] } });
  }
  await expect("mark attendance", call("POST", "/faculty/attendance", { token: FT, body: { batchId: BATCH_A, subjectId: SUB_A, date: "2026-09-23", records: [{ studentId: S1, status: "Late" }, { studentId: S2, status: "Absent" }] } }), 200);
  await expect("insights", call("GET", "/faculty/me/insights", { token: FT }), 200, (r) => Array.isArray(r.data.attendanceInsights));
  await expect("AI generate gated by feature flag → 403", call("POST", "/faculty/ai/generate", { token: FT, body: { type: "dpp", subjectName: "Physics", topic: "Optics" } }), 403);
  await expect("faculty → admin route → 403", call("GET", "/admin/data/students", { token: FT }), 403);
  // feature gate: institution B has attendance; disable for A → blocked
  await call("PATCH", `/super-admin/institutions/${A_ID}/feature`, { token: SA, body: { feature: "attendance" } });
  await expect("attendance blocked when feature disabled", call("GET", `/faculty/me/attendance?batchId=${BATCH_A}&subjectId=${SUB_A}&date=2026-09-22`, { token: FT }), 403);
  await call("PATCH", `/super-admin/institutions/${A_ID}/feature`, { token: SA, body: { feature: "attendance" } });

  // ══ ADMIN DATA FEED ══════════════════════════════════════
  group("Admin: data feed & scoping");
  const feeds = { institution: "institution", "recent-activity": "activity", streams: "streams", batches: "batches", subjects: "subjects", students: "students", faculty: "faculty", staff: "staff", "subject-assignments": "subjectAssignments", "attendance-records": "attendanceRecords", assessments: "assessments", "assessment-marks": "assessmentMarks", projects: "projects", "research-papers": "researchPapers", patents: "patents", "innovation-participations": "innovationParticipations", "faculty-ratings": "facultyRatings", "staff-performance": "staffPerformanceRecords", "time-slots": "timeSlots", "timetable-entries": "timetableEntries" };
  for (const [path, key] of Object.entries(feeds)) {
    await expect(`GET /admin/data/${path}`, call("GET", `/admin/data/${path}`, { token: AA }), 200, (r) => r.data[key] !== undefined);
  }
  await expect("institution admin sees own assessments", call("GET", "/admin/data/assessments", { token: AA }), 200, (r) => r.data.assessments.some((a) => a.id === ASM));
  await expect("other institution admin does NOT see them", call("GET", "/admin/data/assessments", { token: AB }), 200, (r) => !r.data.assessments.some((a) => a.id === ASM));
  await expect("marks scoped", call("GET", "/admin/data/assessment-marks", { token: AB }), 200, (r) => !r.data.assessmentMarks.some((m) => m.assessmentId === ASM));
  await expect("attendance scoped", call("GET", "/admin/data/attendance-records", { token: AB }), 200, (r) => !r.data.attendanceRecords.some((a) => a.studentId === S1));
  await expect("institution profile is own", call("GET", "/admin/data/institution", { token: AB }), 200, (r) => r.data.institution.id === B_ID);
  await expect("recent activity scoped", call("GET", "/admin/data/recent-activity", { token: AB }), 200, (r) => !r.data.activity.some((a) => /Riya Sen/.test(a.details)));
  await expect("global benchmark", call("GET", "/admin/data/global-benchmark", { token: AA }), 200, (r) => typeof r.data.totalInstitutions === "number");
  await expect("analytics insights without AI key → 503 (or 200 with key)", call("POST", "/admin/data/analytics-insights", { token: AA, body: { totalStudents: 3, highRiskCount: 1, mediumRiskCount: 0 } }), [200, 503]);
  await expect("notify faculty (real notification)", call("POST", `/admin/students/${S1}/notify-faculty`, { token: AA }), 200);
  await expect("faculty received risk notification", call("GET", "/notifications", { token: FT }), 200, (r) => r.data.notifications.some((n) => n.type === "student.risk_alert"));

  // ══ STUDENT ══════════════════════════════════════════════
  group("Student: every endpoint");
  const stu1 = await activate(`riya.${RUN}@e2e.dev`, st1.data.credentials.temporaryPassword);
  const stuB = await activate(`other.${RUN}@e2e.dev`, stB.data.credentials.temporaryPassword);
  const ST = stu1.token;
  await expect("student → admin route → 403", call("GET", "/admin/data/students", { token: ST }), 403);
  await expect("student → super admin route → 403", call("GET", "/super-admin/users", { token: ST }), 403);
  await expect("student → faculty route → 403", call("GET", "/faculty/me/subjects", { token: ST }), 403);
  await expect("dashboard", call("GET", "/student/dashboard", { token: ST }), 200);
  await expect("student sees their own institution's name (header)", call("GET", "/auth/me", { token: ST }), 200, (r) => r.data.user.institutionName === `E2E A ${RUN}`);
  await expect("preferences start at defaults", call("GET", "/student/preferences", { token: ST }), 200, (r) => r.data.preferences.theme === "light" && r.data.preferences.focusMode === false && r.data.preferences.notifications.marks === true);
  await expect("save preferences", call("PUT", "/student/preferences", { token: ST, body: { theme: "dark", focusMode: true, language: "hinglish", aiIntensity: 70, notifications: { marks: false } } }), 200, (r) => r.data.preferences.theme === "dark" && r.data.preferences.focusMode && r.data.preferences.notifications.marks === false && r.data.preferences.notifications.assessments === true);
  await expect("preferences persist (another device / next sign-in)", call("GET", "/student/preferences", { token: ST }), 200, (r) => r.data.preferences.theme === "dark" && r.data.preferences.language === "hinglish" && r.data.preferences.aiIntensity === 70);
  await expect("focus mode is the real account setting", call("GET", "/auth/me", { token: ST }), 200, (r) => r.data.user.focusModeEnabled === true);
  await expect("another student's preferences are untouched", call("GET", "/student/preferences", { token: stuB.token }), 200, (r) => r.data.preferences.theme === "light" && r.data.preferences.focusMode === false);
  await expect("unknown theme → 400", call("PUT", "/student/preferences", { token: ST, body: { theme: "neon" } }), 400);
  await expect("aiIntensity out of range → 400", call("PUT", "/student/preferences", { token: ST, body: { aiIntensity: 500 } }), 400);
  await expect("focusMode must be boolean → 400", call("PUT", "/student/preferences", { token: ST, body: { focusMode: "yes" } }), 400);
  await expect("notification switch must be boolean → 400", call("PUT", "/student/preferences", { token: ST, body: { notifications: { marks: "off" } } }), 400);
  await expect("empty preference update → 400", call("PUT", "/student/preferences", { token: ST, body: {} }), 400);
  await call("PUT", "/student/preferences", { token: ST, body: { focusMode: false, theme: "light" } });
  // The "Marks published" switch is honoured by the server (it was turned off above).
  const marksNotes = async () => (await call("GET", "/notifications", { token: ST })).data.notifications.filter((n) => n.type === "marks.published").length;
  const marksBefore = await marksNotes();
  await call("POST", `/faculty/assessments/${ASM}/marks`, { token: FT, body: { marks: [{ studentId: S1, marksObtained: 17, feedback: "Great work" }] } });
  ok("switched-off notification isn't sent", (await marksNotes()) === marksBefore);
  await call("PUT", "/student/preferences", { token: ST, body: { notifications: { marks: true } } });
  await call("POST", `/faculty/assessments/${ASM}/marks`, { token: FT, body: { marks: [{ studentId: S1, marksObtained: 17, feedback: "Great work" }] } });
  ok("switched back on, it arrives again", (await marksNotes()) === marksBefore + 1);
  await expect("faculty can't read student preferences → 403", call("GET", "/student/preferences", { token: FT }), 403);
  const subs = await expect("subjects seeded from batch", call("GET", "/student/subjects", { token: ST }), 200, (r) => r.data.subjects.some((s) => s.name === "Physics"));
  const MY_SUB = subs.data.subjects[0]._id;
  await call("POST", "/admin/subjects", { token: AA, body: { name: "Chemistry", code: "CHE", streamId: STREAM_A, batchId: BATCH_A, credits: 3 } });
  await expect("a subject added to the batch later reaches existing students", call("GET", "/student/subjects", { token: ST }), 200, (r) => r.data.subjects.some((s) => s.name === "Chemistry") && r.data.subjects.some((s) => s._id === MY_SUB));
  await expect("another institute's student doesn't get it", call("GET", "/student/subjects", { token: stuB.token }), 200, (r) => !r.data.subjects.some((s) => s.name === "Chemistry"));
  await expect("subject summary", call("GET", "/student/subjects/summary", { token: ST }), 200, (r) => typeof r.data.studyStreak === "number");
  await expect("my faculty", call("GET", "/student/subjects/my-faculty", { token: ST }), 200, (r) => r.data.faculty.some((f) => f.id === F1));
  await expect("rate own faculty", call("POST", "/student/subjects/faculty-ratings", { token: ST, body: { facultyId: F1, subjectId: SUB_A, teachingEffectiveness: 5, knowledgeLevel: 4, communication: 4, supportiveness: 5 } }), 200);
  await expect("rate faculty who doesn't teach me → 403", call("POST", "/student/subjects/faculty-ratings", { token: ST, body: { facultyId: FB, subjectId: SUB_B, teachingEffectiveness: 1, knowledgeLevel: 1, communication: 1, supportiveness: 1 } }), 403);
  await expect("rating out of range → 400", call("POST", "/student/subjects/faculty-ratings", { token: ST, body: { facultyId: F1, subjectId: SUB_A, teachingEffectiveness: 9, knowledgeLevel: 1, communication: 1, supportiveness: 1 } }), 400);
  await expect("subject by id", call("GET", `/student/subjects/${MY_SUB}`, { token: ST }), 200);
  await expect("other student's subject → 404", call("GET", `/student/subjects/${MY_SUB}`, { token: stuB.token }), 404);
  await expect("learning loop update", call("PUT", `/student/subjects/${MY_SUB}/learning-loop`, { token: ST, body: { watched: { current: 2, total: 10 } } }), 200);
  await expect("mastery update", call("PUT", `/student/subjects/${MY_SUB}/mastery`, { token: ST, body: { mastery: 40 } }), 200);
  for (const p of ["learning-hub", "ai-recommendations", "divided-learn", "resource-viewer", "video-player/support", "notes-resources/content", "revision-planner/content", "learning-path", "analytics-view", "topic/Optics", "topic-resources/Optics", "test-analytics/resources/Optics"]) {
    await expect(`GET /student/subjects/${p}`, call("GET", `/student/subjects/${p}`, { token: ST }), 200);
  }
  const dl = await call("GET", "/student/subjects/divided-learn", { token: ST });
  const allContent = JSON.stringify(dl.data);
  ok("student sees own institute's shared content", allContent.includes("Optics notes"));
  ok("student does NOT see other institute's content", !allContent.includes("Institute B notes"));
  ok("student does NOT see another batch's content", !allContent.includes("Batch-2 only"));
  const topics = await expect("topics for subject", call("GET", "/student/topics/Physics", { token: ST }), 200);
  const tp = topics.data.topics?.[0];
  if (tp) await expect("toggle subtopic", call("PUT", `/student/topics/${tp.id}/subtopics/${tp.subtopics[0].id}`, { token: ST, body: {} }), 200);
  await expect("career fit", call("GET", "/student/career/fit", { token: ST }), 200);
  await expect("career insight without AI key → 503 (or 200)", call("POST", "/student/career/insight", { token: ST, body: { careerId: "engineering" } }), [200, 400, 503]);

  const doubt = await expect("post doubt", call("POST", "/student/doubts", { token: ST, body: { subjectName: "Physics", question: "What is total internal reflection?" } }), 201);
  await expect("post doubt missing question → 400", call("POST", "/student/doubts", { token: ST, body: { subjectName: "Physics" } }), 400);
  await expect("list doubts", call("GET", "/student/doubts", { token: ST }), 200, (r) => r.data.doubts.some((d) => d.id === doubt.data.doubt.id));
  await expect("doubt detail", call("GET", `/student/doubts/${doubt.data.doubt.id}`, { token: ST }), 200);
  await expect("answer doubt", call("POST", `/student/doubts/${doubt.data.doubt.id}/answers`, { token: joined.data.accessToken, body: { answerText: "When light hits a boundary above the critical angle." } }), 201);
  await expect("other institute can't read doubt → 403", call("GET", `/student/doubts/${doubt.data.doubt.id}`, { token: stuB.token }), 403);
  await expect("other institute's doubt list excludes it", call("GET", "/student/doubts", { token: stuB.token }), 200, (r) => !r.data.doubts.some((d) => d.id === doubt.data.doubt.id));

  const circle = await expect("create circle", call("POST", "/student/circles", { token: ST, body: { name: "Optics Crew", exam: "JEE", subject: "Physics", phase: "Revision" } }), 201);
  await expect("list circles", call("GET", "/student/circles", { token: ST }), 200);
  await expect("join circle", call("POST", `/student/circles/${circle.data.circle.id}/join`, { token: ST }), 200);
  await expect("join again → 400", call("POST", `/student/circles/${circle.data.circle.id}/join`, { token: ST }), 400);
  await expect("other institute can't join → 403", call("POST", `/student/circles/${circle.data.circle.id}/join`, { token: stuB.token }), 403);
  await expect("leave circle", call("POST", `/student/circles/${circle.data.circle.id}/leave`, { token: ST }), 200);

  const post = await expect("create strategy post", call("POST", "/student/strategy-posts", { token: ST, body: { title: "How I fixed optics", body: "Daily problems for two weeks.", improvement: "+15 marks", topics: ["Optics"], subjectName: "Phy(sics" } }), 201);
  await expect("list strategy posts (anonymous)", call("GET", "/student/strategy-posts", { token: ST }), 200, (r) => r.data.posts.every((p) => p.author === "Anonymous Student" && p.authorId === undefined));
  await expect("strategy post detail (regex-safe subject)", call("GET", `/student/strategy-posts/${post.data.post.id}`, { token: ST }), 200);
  await expect("delete someone else's post → 403", call("DELETE", `/student/strategy-posts/${post.data.post.id}`, { token: joined.data.accessToken }), 403);
  await expect("delete own post", call("DELETE", `/student/strategy-posts/${post.data.post.id}`, { token: ST }), 200);

  await expect("PYQ sets", call("GET", "/student/tests/pyq-sets", { token: ST }), 200);
  const tr = await expect("submit test result", call("POST", "/student/tests/submit", { token: ST, body: { testName: "Optics Mock", subjectName: "Physics", score: 68, questions: [{ id: BANK_QUESTION_ID }], answers: [{ questionId: BANK_QUESTION_ID, selectedAnswer: "Air" }], topicBreakdown: [{ topic: "Refraction", correct: 6, total: 10, accuracy: 60 }], weakConcepts: ["Refraction"] } }), 201, (r) => !!r.data.fixPlan);
  await expect("submit test score > 100 → 400", call("POST", "/student/tests/submit", { token: ST, body: { testName: "x", subjectName: "Physics", score: 150 } }), 400);
  await expect("upcoming tests", call("GET", "/student/tests/upcoming", { token: ST }), 200);
  await expect("completed tests", call("GET", "/student/tests/completed", { token: ST }), 200, (r) => r.data.tests.length >= 1);
  await expect("recent results", call("GET", "/student/tests/recent", { token: ST }), 200);
  await expect("fix plan", call("GET", `/student/tests/${tr.data.testResult._id}/fix-plan`, { token: ST }), 200);
  await expect("other student's fix plan → 404", call("GET", `/student/tests/${tr.data.testResult._id}/fix-plan`, { token: stuB.token }), 404);
  const fps = await expect("list my fix plans", call("GET", "/student/tests/fix-plans", { token: ST }), 200, (r) => r.data.plans.some((p) => p.testName === "Optics Mock" && p.steps.length > 0 && !p.isCompleted));
  const FP = fps.data.plans.find((p) => p.testName === "Optics Mock").id;
  await expect("other student's fix-plan list excludes it", call("GET", "/student/tests/fix-plans", { token: stuB.token }), 200, (r) => !r.data.plans.some((p) => p.id === FP));
  await expect("other student can't complete it → 404", call("PATCH", `/student/tests/fix-plans/${FP}/complete`, { token: stuB.token }), 404);
  await expect("complete fix plan malformed id → 400", call("PATCH", "/student/tests/fix-plans/not-an-id/complete", { token: ST }), 400);
  await expect("complete fix plan", call("PATCH", `/student/tests/fix-plans/${FP}/complete`, { token: ST }), 200, (r) => !!r.data.completedAt);
  await expect("complete fix plan twice → 400", call("PATCH", `/student/tests/fix-plans/${FP}/complete`, { token: ST }), 400);
  await expect("progress overview", call("GET", "/student/progress", { token: ST }), 200, (r) => r.data.tests.count >= 1 && r.data.weakTopics.open >= 1 && Array.isArray(r.data.studyTime.days));

  const today = new Date().toISOString().slice(0, 10);
  const task = await expect("create task (mass-assignment stripped)", call("POST", "/student/tasks", { token: ST, body: { title: "Revise optics", dueDate: today, type: "study", pointsEarned: 9999, status: "completed", studentId: SB } }), 201, (r) => r.data.task.pointsEarned === 0 && r.data.task.status === "pending");
  await expect("create task bad date → 400", call("POST", "/student/tasks", { token: ST, body: { title: "x", dueDate: "tomorrow" } }), 400);
  await expect("list tasks", call("GET", "/student/tasks", { token: ST }), 200);
  await expect("today's tasks", call("GET", "/student/tasks/today", { token: ST }), 200, (r) => r.data.tasks.length >= 1);
  await expect("update task can't move it to another student", call("PUT", `/student/tasks/${task.data.task._id}`, { token: ST, body: { studentId: SB, title: "Revise optics!" } }), 200, (r) => r.data.task.title === "Revise optics!");
  await expect("other student can't see it", call("GET", "/student/tasks", { token: stuB.token }), 200, (r) => !r.data.tasks.some((t) => t._id === task.data.task._id));
  await expect("other student can't update it → 404", call("PUT", `/student/tasks/${task.data.task._id}`, { token: stuB.token, body: { title: "x" } }), 404);
  await expect("complete task awards points", call("PATCH", `/student/tasks/${task.data.task._id}/complete`, { token: ST }), 200, (r) => r.data.pointsEarned > 0);
  await expect("complete twice → 400", call("PATCH", `/student/tasks/${task.data.task._id}/complete`, { token: ST }), 400);
  await expect("delete task", call("DELETE", `/student/tasks/${task.data.task._id}`, { token: ST }), 200);

  await expect("points today", call("GET", "/student/planner/points/today", { token: ST }), 200);
  await expect("points weekly", call("GET", "/student/planner/points/weekly", { token: ST }), 200);
  await expect("save daily points", call("POST", "/student/planner/points", { token: ST, body: { studyHours: 2 } }), [200, 201]);
  const rev = await expect("create revision item", call("POST", "/student/planner/revisions/create", { token: ST, body: { subjectName: "Physics", topics: ["Refraction"] } }), 201);
  await expect("create revision without topics → 400", call("POST", "/student/planner/revisions/create", { token: ST, body: { subjectName: "Physics" } }), 400);
  await expect("list revisions", call("GET", "/student/planner/revisions", { token: ST }), 200);
  const revId = rev.data?.items?.[0]?._id;
  if (revId) await expect("complete revision", call("PATCH", `/student/planner/revisions/${revId}/complete`, { token: ST, body: { quality: 4 } }), 200);
  await expect("planner timetable", call("GET", "/student/planner/timetable", { token: ST }), 200);
  await expect("best time slots", call("GET", "/student/planner/best-time-slots", { token: ST }), 200);
  await expect("class hours", call("GET", "/student/planner/class-hours", { token: ST }), 200);
  await expect("analytics", call("GET", "/student/analytics", { token: ST }), 200);

  await expect("results: faculty marks + attendance visible", call("GET", "/student/results", { token: ST }), 200, (r) => {
    const a = r.data.assessments.find((x) => x.id === ASM);
    return a && a.marksObtained === 17 && a.feedback === "Great work" && r.data.attendance.some((x) => x.subjectId === SUB_A && x.total >= 6);
  });
  await expect("results: other student sees only their own", call("GET", "/student/results", { token: stuB.token }), 200, (r) => !r.data.assessments.some((x) => x.id === ASM));
  await expect("leaderboard (live, institution-scoped)", call("GET", "/student/leaderboard?category=overall&period=allTime", { token: ST }), 200, (r) => r.data.entries.length >= 1 && r.data.me && !r.data.entries.some((e) => e.studentId === SB));
  await expect("leaderboard per subject", call("GET", "/student/leaderboard?category=Physics&period=monthly", { token: ST }), 200);
  await expect("leaderboard unknown category → 400", call("GET", "/student/leaderboard?category=Hacking", { token: ST }), 400);
  await expect("my ranks", call("GET", "/student/leaderboard/me", { token: ST }), 200, (r) => r.data.ranks.some((x) => x.category === "overall"));
  await expect("peer insights (aggregate only)", call("GET", "/student/peer-insights", { token: ST }), 200, (r) => r.data.cohort.memberCount >= 2 && !JSON.stringify(r.data).includes("Kunal"));

  // ══ NOTIFICATIONS & MESSAGES ═════════════════════════════
  group("Notifications & messaging");
  const notes = await expect("student notifications (assessment + marks + low attendance)", call("GET", "/notifications", { token: stu1.token }), 200, (r) => ["assessment.created", "marks.published"].every((t) => r.data.notifications.some((n) => n.type === t)));
  const s2 = await activate(st2.data.student.email, st2.data.credentials.temporaryPassword);
  await expect("low-attendance notification for S2", call("GET", "/notifications", { token: s2.token }), 200, (r) => r.data.notifications.some((n) => n.type === "attendance.low"));
  const nid = notes.data.notifications[0].id;
  await expect("mark one read", call("PUT", `/notifications/${nid}/read`, { token: ST }), 200, (r) => !!r.data.notification.readAt);
  await expect("can't mark someone else's notification → 404", call("PUT", `/notifications/${nid}/read`, { token: s2.token }), 404);
  await expect("mark all read", call("PUT", "/notifications/read-all", { token: ST }), 200);
  await expect("unread count now 0", call("GET", "/notifications", { token: ST }), 200, (r) => r.data.unreadCount === 0);

  const m1 = await expect("student → own faculty message", call("POST", "/messages", { token: ST, body: { recipientId: F1, recipientRole: "faculty", body: "Can you explain Q3?" } }), 201);
  await expect("student → other institute faculty → 403", call("POST", "/messages", { token: ST, body: { recipientId: FB, recipientRole: "faculty", body: "hi" } }), 403);
  await expect("student → other student → 403", call("POST", "/messages", { token: ST, body: { recipientId: S2, recipientRole: "student", body: "hi" } }), 403);
  await expect("spoofed recipientRole → 404", call("POST", "/messages", { token: ST, body: { recipientId: F1, recipientRole: "super_admin", body: "hi" } }), 404);
  await expect("empty message → 400", call("POST", "/messages", { token: ST, body: { recipientId: F1, recipientRole: "faculty", body: "  " } }), 400);
  await expect("faculty replies", call("POST", "/messages", { token: FT, body: { recipientId: S1, recipientRole: "student", body: "Sure, see page 42." } }), 201);
  await expect("threads", call("GET", "/messages/threads", { token: ST }), 200, (r) => r.data.threads.some((t) => t.otherUserId === F1 && t.unreadCount === 1));
  await expect("thread messages", call("GET", `/messages/threads/${m1.data.message.threadId}`, { token: ST }), 200, (r) => r.data.messages.length === 2);
  await expect("outsider can't read thread → 403", call("GET", `/messages/threads/${m1.data.message.threadId}`, { token: s2.token }), 403);
  await expect("admin → own student", call("POST", "/messages", { token: AA, body: { recipientId: S1, recipientRole: "student", body: "Welcome!" } }), 201);
  await expect("admin → other institute student → 403", call("POST", "/messages", { token: AA, body: { recipientId: SB, recipientRole: "student", body: "x" } }), 403);

  // ══ SUPER ADMIN — users, sessions, emergency ═════════════
  group("Super Admin: users, sessions, system controls");
  const users = await expect("platform users with institution names", call("GET", "/super-admin/users", { token: SA }), 200, (r) => r.data.users.find((u) => u.id === S1)?.institution === `E2E A ${RUN}`);
  await expect("users filtered by role", call("GET", "/super-admin/users?role=faculty", { token: SA }), 200, (r) => r.data.users.every((u) => u.role === "faculty"));
  const saId = users.data.users.find((u) => u.role === "super_admin" && u.email === SA_EMAIL).id;
  await expect("can't suspend yourself → 409", call("PATCH", `/super-admin/users/super_admin/${saId}/status`, { token: SA, body: { isActive: false } }), 409);
  await expect("can't reset own password here → 409", call("POST", `/super-admin/users/super_admin/${saId}/reset-password`, { token: SA }), 409);
  await expect("status requires boolean → 400", call("PATCH", `/super-admin/users/student/${S3}/status`, { token: SA, body: { isActive: "no" } }), 400);
  await expect("invalid role → 400", call("PATCH", `/super-admin/users/wizard/${S3}/status`, { token: SA, body: { isActive: false } }), 400);
  const s3 = await activate(`tara.${RUN}@e2e.dev`, st3.data.credentials.temporaryPassword);
  await expect("suspend student", call("PATCH", `/super-admin/users/student/${S3}/status`, { token: SA, body: { isActive: false, reason: "test" } }), 200);
  await expect("suspended student's token rejected immediately", call("GET", "/student/dashboard", { token: s3.token }), 403);
  await expect("suspended student can't log in", login(`tara.${RUN}@e2e.dev`, NEW_PW), 403);
  await expect("reactivate student", call("PATCH", `/super-admin/users/student/${S3}/status`, { token: SA, body: { isActive: true } }), 200);
  const s3b = await login(`tara.${RUN}@e2e.dev`, NEW_PW);
  await expect("force logout", call("POST", `/super-admin/users/student/${S3}/force-logout`, { token: SA }), 200);
    await expect("force-logged-out access token rejected", call("GET", "/student/dashboard", { token: s3b.data.accessToken }), 401);
  await expect("force-logged-out refresh rejected", call("POST", "/auth/refresh", { cookie: s3b.cookie }), 401);
  const rp = await expect("reset password returns temp password", call("POST", `/super-admin/users/student/${S3}/reset-password`, { token: SA }), 200, (r) => !!r.data.temporaryPassword);
  await expect("reset user must change password", login(`tara.${RUN}@e2e.dev`, rp.data.temporaryPassword), 200, (r) => r.data.user.mustChangePassword === true);
  const sess = await expect("active sessions", call("GET", "/super-admin/sessions", { token: SA }), 200, (r) => r.data.sessions.length > 0);
  const mine = sess.data.sessions.find((s) => s.email === `riya.${RUN}@e2e.dev`);
  if (mine) {
    await expect("terminate one session", call("POST", `/super-admin/sessions/${mine.id}/terminate`, { token: SA }), 200);
    await expect("terminate again → 400", call("POST", `/super-admin/sessions/${mine.id}/terminate`, { token: SA }), 400);
  }
  await expect("dashboard stats", call("GET", "/super-admin/dashboard", { token: SA }), 200, (r) => r.data.totalInstitutions >= 2);
  await expect("audit logs", call("GET", "/super-admin/audit-logs?limit=50", { token: SA }), 200, (r) => r.data.logs.length > 0);
  await expect("audit logs bad limit handled", call("GET", "/super-admin/audit-logs?limit=abc", { token: SA }), 200);
  await expect("audit logs operator injection in query is inert", call("GET", "/super-admin/audit-logs?role[$ne]=x", { token: SA }), 200);
  await expect("AI usage", call("GET", "/super-admin/ai-usage", { token: SA }), 200);
  await expect("platform settings", call("GET", "/super-admin/system/settings", { token: SA }), 200);
  await expect("update platform settings", call("PUT", "/super-admin/system/settings", { token: SA, body: { maintenanceBannerMessage: "E2E", defaultTrialDays: 21 } }), 200, (r) => r.data.defaultTrialDays === 21);
  await call("PUT", "/super-admin/system/settings", { token: SA, body: { maintenanceBannerMessage: "" } });
  await expect("system status", call("GET", "/super-admin/system/status", { token: SA }), 200, (r) => r.data.database === "connected");
  const sec = await expect("security events recorded", call("GET", "/super-admin/security/events?days=1&limit=500", { token: SA }), 200, (r) => {
    const ev = r.data.events;
    return ev.some((e) => e.type === "login_failure" && e.email === `nobody.${RUN}@x.dev` && e.severity === "low")
      && ev.some((e) => e.type === "login_failure" && e.email === SA_EMAIL && e.severity === "medium")
      && ev.some((e) => e.type === "password_reset" && e.email === `tara.${RUN}@e2e.dev`)
      && ev.some((e) => e.type === "sessions_revoked" && e.email === `tara.${RUN}@e2e.dev`)
      && ev.some((e) => e.type === "login_denied" && e.email === `tara.${RUN}@e2e.dev`)
      && ev.some((e) => e.type === "password_changed");
  });
  ok("security events carry institution names", sec.data.events.some((e) => e.institution === `E2E A ${RUN}`));
  ok("security stats + monitoring summary present", typeof sec.data.stats.last24h === "number" && Array.isArray(sec.data.summary.topIps) && sec.data.retentionDays === 90);
  await expect("security events severity filter", call("GET", "/super-admin/security/events?severity=medium", { token: SA }), 200, (r) => r.data.events.length > 0 && r.data.events.every((e) => e.severity === "medium"));
  await expect("security events search", call("GET", `/super-admin/security/events?search=${encodeURIComponent("nobody." + RUN)}`, { token: SA }), 200, (r) => r.data.events.length > 0 && r.data.events.every((e) => e.email.includes(RUN)));
  await expect("security events hostile query is inert", call("GET", `/super-admin/security/events?severity[$ne]=x&type=bogus&search=${encodeURIComponent("(a+)+$")}&limit=abc&days=9999`, { token: SA }), 200);
  await expect("security policies reflect real config", call("GET", "/super-admin/security/policies", { token: SA }), 200, (r) => r.data.groups.length === 4 && JSON.stringify(r.data).includes("8 characters") && JSON.stringify(r.data).includes("Two-factor authentication"));
  await expect("freeze platform", call("POST", "/super-admin/system/freeze", { token: SA, body: { freeze: true, reason: "e2e" } }), 200);
  await expect("frozen: admin write blocked (503)", call("POST", "/admin/streams", { token: AA, body: { name: "x", code: "x" } }), 503);
  await expect("frozen: admin read still works", call("GET", "/admin/data/streams", { token: AA }), 200);
  await expect("frozen: super admin still writes", call("PUT", "/super-admin/system/settings", { token: SA, body: { defaultTrialDays: 14 } }), 200);
  await expect("unfreeze", call("POST", "/super-admin/system/freeze", { token: SA, body: { freeze: false } }), 200);
  await expect("kill switch on", call("POST", "/super-admin/system/kill-switch", { token: SA, body: { activate: true, reason: "e2e" } }), 200);
  await expect("killed: admin read blocked (503)", call("GET", "/admin/data/streams", { token: AA }), 503);
  await expect("killed: super admin unaffected", call("GET", "/super-admin/dashboard", { token: SA }), 200);
  await expect("kill switch off", call("POST", "/super-admin/system/kill-switch", { token: SA, body: { activate: false } }), 200);
  await expect("platform back to normal", call("GET", "/admin/data/streams", { token: AA }), 200);
  await expect("suspend institution B", call("PATCH", `/super-admin/institutions/${B_ID}/status`, { token: SA, body: { status: "suspended" } }), 200);
  await expect("suspended institute: existing token blocked at once", call("GET", "/admin/data/streams", { token: AB }), 403);
  await expect("suspended institute: login blocked", login(iB.data.admin.email, NEW_PW), 403);
  await expect("suspended institute: student blocked", call("GET", "/student/dashboard", { token: stuB.token }), 403);
  await expect("reactivate institution B", call("PATCH", `/super-admin/institutions/${B_ID}/status`, { token: SA, body: { status: "active" } }), 200);
  await expect("institute B works again", call("GET", "/admin/data/streams", { token: AB }), 200);
  await expect("admin → super admin route → 403", call("GET", "/super-admin/users", { token: AA }), 403);

  // ══ VISIBILITY: an institution admin never sees Super Admin activity ══
  group("Visibility: admin can't see Super Admin actions");
  const saLog = await expect("super admin's own log has its actions on institution A", call("GET", "/super-admin/audit-logs?limit=500", { token: SA }), 200, (r) =>
    ["user.force_logout", "user.password_reset", "user.suspended", "institution.feature_toggled"].every((a) => r.data.logs.some((l) => l.action === a || l.action.startsWith(a.split(".")[0] + "."))));
  ok("super admin actions are platform-level (no institution attached)", saLog.data.logs.filter((l) => l.role === "super_admin").length > 0);
  const feedA = await expect("admin A activity feed", call("GET", "/admin/data/recent-activity?limit=100", { token: AA }), 200);
  ok("admin feed contains no Super Admin entries", !feedA.data.activity.some((a) => a.role === "super_admin"), feedA.data.activity.filter((a) => a.role === "super_admin").map((a) => a.action).join(","));
  ok("admin feed never shows SA-only actions (force logout / password reset / suspension / plan / feature)", !feedA.data.activity.some((a) => /force_logout|password_reset|user.suspended|user.activated|institution.(plan|feature|status|updated|suspended)|plan./.test(a.action)), feedA.data.activity.map((a) => a.action).join(","));
  ok("admin feed does show the institution's own events (self-enrolment via joining link)", feedA.data.activity.some((a) => a.action === "student.self_joined" && a.role === "student"));
  ok("admin feed shows only admin/faculty/student actors", feedA.data.activity.every((a) => ["admin", "faculty", "student"].includes(a.role)), [...new Set(feedA.data.activity.map((a) => a.role))].join(","));
  await expect("admin B feed has nothing from institution A", call("GET", "/admin/data/recent-activity?limit=100", { token: AB }), 200, (r) => !r.data.activity.some((a) => (a.details || "").includes(`E2E A ${RUN}`) || (a.details || "").includes("Riya")));
  await expect("institution profile hides platform audit fields", call("GET", "/admin/data/institution", { token: AA }), 200, (r) => {
    const i = r.data.institution;
    return i.name === `E2E A ${RUN}` && i.modifiedBy === undefined && i.updatedAt === undefined && i.createdAt === undefined && i.adminEmail === undefined;
  });
  await expect("admin can't read Super Admin security events", call("GET", "/super-admin/security/events", { token: AA }), 403);
  await expect("admin can't list platform sessions", call("GET", "/super-admin/sessions", { token: AA }), 403);

  // ══ ADMIN ACCOUNT STATUS (the Activate/Deactivate buttons) ══
  group("Admin: activate / deactivate accounts");
  await expect("student list exposes Active/Inactive status", call("GET", "/admin/data/students", { token: AA }), 200, (r) => r.data.students.every((s) => s.status === "Active" || s.status === "Inactive"));
  await expect("faculty list exposes status", call("GET", "/admin/data/faculty", { token: AA }), 200, (r) => r.data.faculty.every((f) => f.status === "Active" || f.status === "Inactive"));
  await expect("admin deactivates a student", call("PUT", `/admin/students/${S3}`, { token: AA, body: { status: "Inactive" } }), 200, (r) => r.data.student.status === "Inactive" && r.data.student.isActive === false);
  await expect("deactivated student can't sign in", login(`tara.${RUN}@e2e.dev`, rp.data.temporaryPassword), 403);
  await expect("unknown status value is ignored", call("PUT", `/admin/students/${S3}`, { token: AA, body: { status: "Banana" } }), 200, (r) => r.data.student.status === "Inactive");
  await expect("admin reactivates the student", call("PUT", `/admin/students/${S3}`, { token: AA, body: { status: "Active" } }), 200, (r) => r.data.student.status === "Active");
  await expect("reactivated student can sign in again", login(`tara.${RUN}@e2e.dev`, rp.data.temporaryPassword), 200);
  await expect("other institution's admin can't deactivate the student → 403", call("PUT", `/admin/students/${S3}`, { token: AB, body: { status: "Inactive" } }), 403);
  // A Super Admin suspension is a platform hold the institution can't undo (and can't see).
  await expect("super admin suspends the student (platform hold)", call("PATCH", `/super-admin/users/student/${S3}/status`, { token: SA, body: { isActive: false, reason: "policy" } }), 200);
  await expect("admin sees only 'Inactive' — no platform details", call("GET", "/admin/data/students", { token: AA }), 200, (r) => {
    const s = r.data.students.find((x) => x.id === S3);
    return s && s.status === "Inactive" && !("platformSuspended" in s);
  });
  await expect("admin can't lift a platform hold → 409", call("PUT", `/admin/students/${S3}`, { token: AA, body: { status: "Active" } }), 409);
  await expect("held student still can't sign in", login(`tara.${RUN}@e2e.dev`, rp.data.temporaryPassword), 403);
  await expect("platform users list shows the hold to the super admin", call("GET", "/super-admin/users?role=student", { token: SA }), 200, (r) => r.data.users.find((u) => u.id === S3)?.status === "suspended");
  await expect("super admin lifts the hold", call("PATCH", `/super-admin/users/student/${S3}/status`, { token: SA, body: { isActive: true } }), 200);
  await expect("admin sees the student Active again", call("GET", "/admin/data/students", { token: AA }), 200, (r) => r.data.students.find((x) => x.id === S3)?.status === "Active");
  await expect("student can sign in after the hold is lifted", login(`tara.${RUN}@e2e.dev`, rp.data.temporaryPassword), 200);
  await expect("admin deactivates a faculty member", call("PUT", `/admin/faculty/${F2}`, { token: AA, body: { status: "Inactive" } }), 200, (r) => r.data.faculty.status === "Inactive");
  await expect("admin reactivates the faculty member", call("PUT", `/admin/faculty/${F2}`, { token: AA, body: { status: "Active" } }), 200, (r) => r.data.faculty.status === "Active");

  // ══ CLEANUP-STYLE DELETES (cascade) ══════════════════════
  group("Deletes & cascades");
  await expect("delete other institute's student → 403", call("DELETE", `/admin/students/${S1}`, { token: AB }), 403);
  await expect("delete class", call("DELETE", `/admin/timetable-entries/${tt.data.entry.id}`, { token: AA }), 200);
  await expect("remove assignment", call("DELETE", `/admin/subject-assignments/${asg.data.assignment.id}`, { token: AA }), 200);
  await expect("delete faculty F2 (cascades assignments)", call("DELETE", `/admin/faculty/${F2}`, { token: AA }), 200);
  await expect("F2 assignments gone", call("GET", "/admin/data/subject-assignments", { token: AA }), 200, (r) => !r.data.subjectAssignments.some((a) => a.facultyId === F2));
  await expect("delete student S2 (cascades records)", call("DELETE", `/admin/students/${S2}`, { token: AA }), 200);
  await expect("S2 marks gone", call("GET", "/admin/data/assessment-marks", { token: AA }), 200, (r) => !r.data.assessmentMarks.some((m) => m.studentId === S2));
  await expect("S2 session gone", call("GET", "/student/dashboard", { token: s2.token }), 401);
  await expect("delete batch with students → 409", call("DELETE", `/admin/batches/${BATCH_A}`, { token: AA }), 409);
  await expect("delete staff", call("DELETE", `/admin/staff/${STAFF}`, { token: AA }), 200);
  await expect("delete content", call("DELETE", `/admin/content/${cBatch.data.content.id}`, { token: AA }), 200);
  const emptyStream = await call("POST", "/admin/streams", { token: AA, body: { name: "Temp", code: `TMP${RUN}` } });
  const emptyBatch = await call("POST", "/admin/batches", { token: AA, body: { name: "Temp", streamId: emptyStream.data.stream.id } });
  const emptySub = await call("POST", "/admin/subjects", { token: AA, body: { name: "Temp", code: "TMP" } });
  await expect("delete subject", call("DELETE", `/admin/subjects/${emptySub.data.subject.id}`, { token: AA }), 200);
  await expect("delete batch", call("DELETE", `/admin/batches/${emptyBatch.data.batch.id}`, { token: AA }), 200);
  await expect("delete stream", call("DELETE", `/admin/streams/${emptyStream.data.stream.id}`, { token: AA }), 200);

  // ══ AUTH SWEEP: every protected route rejects anonymous calls ══
  // ══ SECURITY: public token endpoints ══════════════════════
  group("Security: public token endpoints");
  const forgotLeak = await call("POST", "/auth/forgot-password", { body: { identifier: `ghost2.${RUN}@e2e.dev` } });
  ok("recovery response carries no token or delivery metadata", !/token|delivered|institutionUser/i.test(JSON.stringify(forgotLeak.json)), JSON.stringify(forgotLeak.json));
  const badToken = "b".repeat(64);
  const activateLeak = await call("POST", `/auth/activate/${badToken}`, { body: { password: NEW_PW } });
  ok("activation errors never echo the token or its hash", !JSON.stringify(activateLeak.json).includes(badToken) && !/hash/i.test(JSON.stringify(activateLeak.json)));
  ok("activation never returns a session", !/accessToken|refreshToken/.test(JSON.stringify(activateLeak.json)));
  const resetLeak = await call("POST", `/auth/reset-password/${badToken}`, { body: { password: NEW_PW } });
  ok("reset errors never echo the token", !JSON.stringify(resetLeak.json).includes(badToken));

  // ══ SELF-SERVICE RECOVERY FOR FACULTY AND STUDENTS ══════
  group("Faculty & student password recovery");

  // Student: the same emailed single-use link, the same session revocation.
  const stuResetPw = "StudentReset1" + RUN.slice(-4);
  const stuResetBefore = mailTo(`other.${RUN}@e2e.dev`).filter((m) => /reset-password/.test(m.html)).length;
  await expect("student recovery request is accepted", call("POST", "/auth/forgot-password", { body: { identifier: `other.${RUN}@e2e.dev` } }), 200);
  const stuResetToken = linkTokenFrom(`other.${RUN}@e2e.dev`, "reset-password");
  ok("student recovery sends a reset link", !!stuResetToken && mailTo(`other.${RUN}@e2e.dev`).filter((m) => /reset-password/.test(m.html)).length === stuResetBefore + 1);
  await expect("student reset link sets a new password", call("POST", `/auth/reset-password/${stuResetToken}`, { body: { password: stuResetPw } }), 200);
  await expect("student's previous session is revoked", call("GET", "/auth/me", { token: stuB.token }), 401);
  await expect("student signs in with the reset password", login(`other.${RUN}@e2e.dev`, stuResetPw), 200, (r) => r.data.role === "student");

  // Faculty: recovery by email works for institution faculty too.
  const facEmail = `recover.faculty.${RUN}@e2e.dev`;
  const rf = await expect("create recoverable faculty", call("POST", "/admin/faculty", { token: AA, body: { name: "Recovery Faculty", email: facEmail, department: "Physics" } }), 201, (r) => !!r.data.credentials.temporaryPassword);
  const rfSession = await activate(facEmail, rf.data.credentials.temporaryPassword);
  const facResetPw = "FacultyReset1" + RUN.slice(-4);
  await expect("faculty recovery request is accepted", call("POST", "/auth/forgot-password", { body: { identifier: facEmail } }), 200);
  const facResetToken = linkTokenFrom(facEmail, "reset-password");
  ok("faculty recovery sends a reset link", !!facResetToken);
  await expect("faculty reset link sets a new password", call("POST", `/auth/reset-password/${facResetToken}`, { body: { password: facResetPw } }), 200);
  await expect("faculty's previous session is revoked", call("GET", "/auth/me", { token: rfSession.token }), 401);
  await expect("faculty signs in with the reset password", login(facEmail, facResetPw), 200, (r) => r.data.role === "faculty");

  // A reset never reactivates a deactivated account, even with a valid token.
  const stuDeactivated = await Student.findOne({ email: `other.${RUN}@e2e.dev` }).lean();
  await Admin.updateOne({ _id: iE.data.admin.id }, { $set: { isActive: false } });
  const deactivatedResetBefore = mailTo(iE.data.admin.email).filter((m) => /reset-password/.test(m.html)).length;
  await call("POST", "/auth/forgot-password", { body: { identifier: iE.data.admin.email } });
  ok(
    "a deactivated administrator gets no reset link",
    mailTo(iE.data.admin.email).filter((m) => /reset-password/.test(m.html)).length === deactivatedResetBefore
  );
  await Admin.updateOne({ _id: iE.data.admin.id }, { $set: { isActive: true } });
  ok("recovery leaves unrelated accounts untouched", !!stuDeactivated && stuDeactivated.isActive === true);
  // The per-IP bucket is shared by activate/forgot/reset; run this last so it
  // cannot interfere with the valid flows above.
  let tokenLimited = false;
  for (let i = 0; i < 30 && !tokenLimited; i++) {
    const r = await call("POST", `/auth/activate/${"c".repeat(64)}`, { body: { password: NEW_PW } });
    if (r.status === 429) tokenLimited = true;
  }
  ok("repeated activation attempts are rate limited", tokenLimited);


  group("Authorization sweep (every route)");
  const routes = routeTable();
  let anonFail = [];
  for (const r of routes) {
    if (r.path.startsWith("/api/auth/") || r.path.startsWith("/api/public/") || r.path === "/api/health") continue;
    const p = r.path.replace(/^\/api/, "").replace(/:[^/]+/g, "000000000000000000000000");
    const res = await call(r.method, p, { body: ["POST", "PUT", "PATCH"].includes(r.method) ? {} : undefined });
    if (res.status !== 401) anonFail.push(`${r.method} ${r.path} → ${res.status}`);
  }
  ok(`all ${routes.length} protected routes return 401 without a token`, anonFail.length === 0, anonFail.join("; "));
  const roleChecks = [["/super-admin", AA, "admin"], ["/super-admin", FT, "faculty"], ["/super-admin", ST, "student"], ["/admin", ST, "student"], ["/admin", FT, "faculty"], ["/student", AA, "admin"], ["/student", FT, "faculty"], ["/faculty", ST, "student"]];
  for (const [prefix, token, who] of roleChecks) {
    const wrong = [];
    for (const r of routes.filter((x) => x.path.startsWith(`/api${prefix}/`))) {
      const p = r.path.replace(/^\/api/, "").replace(/:[^/]+/g, "000000000000000000000000");
      const res = await call(r.method, p, { token, body: ["POST", "PUT", "PATCH"].includes(r.method) ? {} : undefined });
      if (res.status !== 403) wrong.push(`${r.method} ${r.path} → ${res.status}`);
    }
    ok(`${who} gets 403 on every ${prefix} route`, wrong.length === 0, wrong.slice(0, 5).join("; "));
  }

  // Production must refuse to boot with missing security-critical config.
  // Kept last: spawning a separate process takes longer than the test
  // server's keep-alive timeout, so running it between HTTP checks would
  // leave a dead pooled socket for the next request.
  const productionGuard = () => {
    try {
      execFileSync(process.execPath, ["server.js"], {
        cwd: BACKEND_ROOT,
        env: {
          ...process.env,
          NODE_ENV: "production",
          PORT: "5098",
          APP_URL: "",
          CLIENT_ORIGIN: "",
          SMTP_HOST: "",
          SMTP_USER: "",
          SMTP_PASS: "",
          JWT_ACCESS_SECRET: "a".repeat(64),
          JWT_REFRESH_SECRET: "b".repeat(64),
          SUPER_ADMIN_PASSWORD: "NotTheDocumentedDefault1",
        },
        stdio: "pipe",
        timeout: 20000,
      });
      return false;
    } catch (err) {
      return err.status === 1 && /Refusing to start/.test(String(err.stderr || ""));
    }
  };
  ok("production refuses to start without APP_URL and SMTP", productionGuard());

  // Tokens travel in URLs; the request log must never contain one in clear.
  const logPath = process.env.E2E_SERVER_LOG;
  if (logPath && fs.existsSync(logPath)) {
    await sleep(300);
    const requestLog = fs.readFileSync(logPath, "utf8");
    const secrets = [activationTokenA, tokenD2, resetTokenE, expiredResetToken, stuResetToken, facResetToken, badToken];
    const leaked = secrets.filter((t) => t && requestLog.includes(t));
    ok(
      "request logs redact activation and reset tokens",
      leaked.length === 0 && requestLog.includes("/activate/[redacted]") && requestLog.includes("/reset-password/[redacted]"),
      leaked.length ? `${leaked.length} token(s) present in logs` : "redacted"
    );
  }

  // ══ COVERAGE ═════════════════════════════════════════════
  group("Coverage");
  const norm = (p) => p.replace(/\/[0-9a-f]{24}(?=\/|$)/g, "/:id").replace(/\/[0-9a-f]{64}(?=\/|$)/g, "/:token");
  const hitNorm = new Set([...hit].map((h) => { const [m, p] = h.split(" "); return `${m} ${norm("/api" + p)}`; }));
  const untested = routes.filter((r) => {
    const re = new RegExp("^" + r.path.replace(/:[^/]+/g, "[^/]+") + "$");
    return ![...hitNorm].some((h) => { const [m, p] = h.split(" "); return m === r.method && (re.test(p) || re.test(p.replace(/:id|:token/g, "x"))); });
  });
  ok(`every backend route exercised (${routes.length - untested.length}/${routes.length})`, untested.length === 0, untested.map((r) => `${r.method} ${r.path}`).join(", "));

  await mongoose.disconnect().catch(() => {});
  const failed = results.filter((r) => !r.pass);
  console.log(`\n══════ ${results.length - failed.length}/${results.length} checks passed ══════`);
  if (failed.length) {
    console.log("Failures:");
    for (const f of failed) console.log(`  [${f.section}] ${f.name} -- ${f.detail}`);
  }
  process.exit(failed.length ? 1 : 0);
}

// Reads the real route table straight from the Express routers.
function routeTable() {
  const path = require("path");
  const fs = require("fs");
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..");
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  const varToFile = {};
  for (const m of server.matchAll(/const (\w+) = require\("\.\/routes\/(\w+)"\)/g)) varToFile[m[1]] = m[2];
  const out = [];
  for (const m of server.matchAll(/app\.use\("([^"]+)",\s*(?:(\w+)|require\("\.\/routes\/(\w+)"\))\)/g)) {
    const file = m[3] || varToFile[m[2]];
    if (!file) continue;
    const router = require(path.join(root, "routes", file));
    for (const layer of router.stack) {
      if (!layer.route) continue;
      for (const method of Object.keys(layer.route.methods)) out.push({ method: method.toUpperCase(), path: (m[1] + layer.route.path).replace(/\/$/, "") });
    }
  }
  out.push({ method: "GET", path: "/api/health" });
  return out;
}

main().catch((e) => { console.error("SUITE CRASHED:", e); process.exit(2); });
