const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const {
  login,
  refreshAccessToken,
  logout,
  getMe,
  changePassword,
} = require("../controllers/authController");
const { validateLogin, validateChangePassword } = require("../validators/authValidator");
const { protect } = require("../middleware/authMiddleware");

// Only login/refresh are realistic brute-force targets — scoping the
// limiter here (not at the whole /api/auth router level in server.js)
// means an already-authenticated user polling GET /me on every page
// navigation can never get locked out of their own session.
const authAttemptLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });

// Public
router.post("/login", authAttemptLimiter, validateLogin, login);
router.post("/refresh", authAttemptLimiter, refreshAccessToken);
router.post("/logout", logout);

// Protected — any authenticated role, no rate limit needed (a valid JWT
// is already required, which is a much stronger gate than IP-based limits)
router.get("/me", protect, getMe);
router.post("/change-password", protect, validateChangePassword, changePassword);

module.exports = router;
