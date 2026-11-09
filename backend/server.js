require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");

const connectDB = require("./db/connectDB");
const bootstrapAccounts = require("./utils/bootstrapAccounts");
const { loadSystemState } = require("./utils/systemState");
const { notFound, globalErrorHandler } = require("./middleware/errorMiddleware");
const { sanitizeRequest } = require("./middleware/sanitize");

const authRoutes = require("./routes/authRoutes");
const superAdminRoutes = require("./routes/superAdminRoutes");
const adminDataRoutes = require("./routes/adminDataRoutes");
const adminWriteRoutes = require("./routes/adminWriteRoutes");
const studentDashboardRoutes = require("./routes/student_dashboardRoutes");
const studentSubjectRoutes = require("./routes/student_subjectRoutes");
const studentTopicRoutes = require("./routes/student_topicRoutes");
const studentCareerRoutes = require("./routes/student_careerRoutes");
const studentDoubtRoutes = require("./routes/student_doubtRoutes");
const studentCircleRoutes = require("./routes/student_circleRoutes");
const studentStrategyPostRoutes = require("./routes/student_strategyPostRoutes");
const studentTestRoutes = require("./routes/student_testRoutes");
const studentTaskRoutes = require("./routes/student_taskRoutes");
const studentPlannerRoutes = require("./routes/student_plannerRoutes");
const studentAnalyticsRoutes = require("./routes/student_analyticsRoutes");
const studentLeaderboardRoutes = require("./routes/student_leaderboardRoutes");
const studentResultsRoutes = require("./routes/student_resultsRoutes");
const studentPeerRoutes = require("./routes/student_peerRoutes");
const studentProgressRoutes = require("./routes/student_progressRoutes");
const studentPreferencesRoutes = require("./routes/student_preferencesRoutes");
const publicRoutes = require("./routes/publicRoutes");

const { checkConfig } = require("./utils/configCheck");
checkConfig();

const app = express();

// Behind Render/Vercel the client IP arrives in X-Forwarded-For; without
// this every request looks like it comes from the proxy, which breaks
// per-IP rate limiting and the IPs recorded in audit logs / sessions.
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 1));
// Flat query strings only: "?role[$ne]=x" stays the literal string key
// "role[$ne]" instead of becoming a Mongo operator object.
app.set("query parser", "simple");

// ── Security & parsing middleware ───────────────────────────
app.use(helmet());
// Activation and password-reset tokens travel in the URL path. Request logs
// must never contain them, so every logged URL is redacted first.
const redactUrl = (url) => String(url || "").replace(
  /\/(activate|reset-password)\/[a-f0-9]{64}/gi,
  "/$1/[redacted]"
);
morgan.token("safe-url", (req) => redactUrl(req.originalUrl));
app.use(morgan(
  process.env.NODE_ENV === "production"
    ? ':remote-addr - :remote-user [:date[clf]] ":method :safe-url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"'
    : ":method :safe-url :status :response-time ms - :res[content-length]"
));

// Only exact, explicitly configured origins may make credentialed
// requests. (A previous wildcard for "testing-towsoth-*.vercel.app"
// let anyone who deployed a Vercel project with a matching name call
// /api/auth/refresh with a victim's cookie and take over the session.)
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      // Non-browser clients (curl, server-to-server) send no Origin.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      console.warn(`⚠️ CORS blocked origin: "${origin}"`);
      return callback(new Error(`CORS: origin "${origin}" not allowed`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use(sanitizeRequest);

// Baseline per-IP limit for the whole API (login/refresh/join have their
// own much stricter limiters). Generous enough for normal use, including
// admin dashboards that load many collections at once.
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.API_RATE_LIMIT || 3000),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please slow down and try again shortly." },
  })
);

// ── Health check ─────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Towsoth Edu backend is running.",
    database: mongoose.connection.readyState === 1 ? "up" : "down",
    timestamp: new Date(),
  });
});

// ── Routes ───────────────────────────────────────────────────
// Shared auth — every role (student/faculty/admin/super_admin) logs in here
app.use("/api/auth", authRoutes);

// Public — unauthenticated (student self-registration via joining link)
app.use("/api/public", publicRoutes);

// Super Admin — institutions, platform users, audit logs, dashboard
app.use("/api/super-admin", superAdminRoutes);

// Admin — read-only data feed for the admin panel's DataContext
app.use("/api/admin/data", adminDataRoutes);

// Admin — write actions (create/update/delete streams, batches, subjects,
// students, faculty, staff)
app.use("/api/admin", adminWriteRoutes);

// Student panel APIs
app.use("/api/student/dashboard", studentDashboardRoutes);
app.use("/api/student/subjects", studentSubjectRoutes);
app.use("/api/student/topics", studentTopicRoutes);
app.use("/api/student/career", studentCareerRoutes);
app.use("/api/student/doubts", studentDoubtRoutes);
app.use("/api/student/circles", studentCircleRoutes);
app.use("/api/student/strategy-posts", studentStrategyPostRoutes);
app.use("/api/student/tests", studentTestRoutes);
app.use("/api/student/tasks", studentTaskRoutes);
app.use("/api/student/planner", studentPlannerRoutes);
app.use("/api/student/analytics", studentAnalyticsRoutes);
app.use("/api/student/leaderboard", studentLeaderboardRoutes);
app.use("/api/student/results", studentResultsRoutes);
app.use("/api/student/peer-insights", studentPeerRoutes);
app.use("/api/student/progress", studentProgressRoutes);
app.use("/api/student/preferences", studentPreferencesRoutes);
app.use("/api/student/goals", require("./routes/student_goalsRoutes"));
app.use("/api/faculty", require("./routes/facultyRoutes"));
app.use("/api/messages", require("./routes/messageRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/institution", require("./routes/institutionRoutes"));

// ── Error handlers (must be last) ───────────────────────────
app.use(notFound);
app.use(globalErrorHandler);

// ── Boot sequence ────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();
  await bootstrapAccounts();
  await loadSystemState();
  const server = app.listen(PORT, () => {
    console.log(`🚀  Towsoth Edu backend running on http://localhost:${PORT}`);
    console.log(`🌐  NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`✅  CORS allowed origins: ${allowedOrigins.join(", ")}`);
  });

  // Render/Vercel send SIGTERM before replacing an instance. Stop accepting
  // connections, finish in-flight requests, then close the database cleanly.
  const shutdown = (signal) => {
    console.log(`⏹️  ${signal} received — shutting down gracefully.`);
    const force = setTimeout(() => {
      console.error("❌  Shutdown timed out; exiting.");
      process.exit(1);
    }, 15000);
    force.unref();
    server.close(async () => {
      await mongoose.connection.close().catch(() => {});
      console.log("✅  Shutdown complete.");
      process.exit(0);
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

// Only boot when run directly (node server.js), so tests can import the app.
if (require.main === module) start();

module.exports = app;
