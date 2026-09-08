require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");

const connectDB = require("./db/connectDB");
const bootstrapAccounts = require("./utils/bootstrapAccounts");
const { loadSystemState } = require("./utils/systemState");
const { notFound, globalErrorHandler } = require("./middleware/errorMiddleware");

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
const publicRoutes = require("./routes/publicRoutes");

const app = express();

// ── Security & parsing middleware ───────────────────────────
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, curl, server-to-server)
      if (!origin) return callback(null, true);

      // CLIENT_ORIGIN supports comma-separated list:
      // "http://localhost:3000,https://testing-towsoth-rsdx.vercel.app"
      const allowed = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const isVercelPreview =
  /^https:\/\/testing-towsoth(?:-[a-z0-9-]+)*\.vercel\.app$/i.test(origin);

if (allowed.includes(origin) || isVercelPreview) {
  callback(null, true);
} else {
  console.warn(
    `⚠️ CORS blocked origin: "${origin}" | Allowed: ${allowed.join(", ")}`
  );
  callback(new Error(`CORS: origin "${origin}" not allowed`));
}
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── Health check ─────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Towsoth Edu backend is running.", timestamp: new Date() });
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
app.use("/api/faculty", require("./routes/facultyRoutes"));
app.use("/api/messages", require("./routes/messageRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));

// ── Error handlers (must be last) ───────────────────────────
app.use(notFound);
app.use(globalErrorHandler);

// ── Boot sequence ────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();
  await bootstrapAccounts();
  await loadSystemState();
  app.listen(PORT, () => {
    console.log(`🚀  Towsoth Edu backend running on http://localhost:${PORT}`);
    console.log(`🌐  NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`✅  CORS allowed origins: ${process.env.CLIENT_ORIGIN || "http://localhost:3000"}`);
  });
};

start();

module.exports = app;
