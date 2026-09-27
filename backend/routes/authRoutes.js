const express = require("express");
const router = express.Router();
const {
  login,
  refreshAccessToken,
  logout,
  getMe,
  changePassword,
} = require("../controllers/authController");
const { validateLogin, validateChangePassword } = require("../validators/authValidator");
const { protect } = require("../middleware/authMiddleware");
const { loginPerIp, loginPerAccount, refreshLimiter, changePasswordLimiter } = require("../middleware/rateLimits");

// Public
router.post("/login", loginPerIp, loginPerAccount, validateLogin, login);
router.post("/refresh", refreshLimiter, refreshAccessToken);
router.post("/logout", logout);

// Protected — any authenticated role
router.get("/me", protect, getMe);
router.post("/change-password", protect, changePasswordLimiter, validateChangePassword, changePassword);

module.exports = router;
