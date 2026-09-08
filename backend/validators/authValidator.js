const { body, validationResult } = require("express-validator");
const { sendError } = require("../utils/apiResponse");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 400, "Validation failed", errors.array());
  next();
};

const validateLogin = [
  body("email").trim().isEmail().withMessage("Valid email required."),
  body("password").notEmpty().withMessage("Password required."),
  handleValidation,
];

const validateChangePassword = [
  body("currentPassword").notEmpty().withMessage("Current password required."),
  body("newPassword").isLength({ min: 6 }).withMessage("New password min 6 chars."),
  handleValidation,
];

module.exports = { validateLogin, validateChangePassword };
