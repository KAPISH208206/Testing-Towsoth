const { body, validationResult } = require("express-validator");
const { sendError } = require("../utils/apiResponse");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 400, "Validation failed", errors.array());
  next();
};

const validateLogin = [
  body("email").isString().trim().isEmail().withMessage("Valid email required."),
  body("password").isString().notEmpty().isLength({ max: 128 }).withMessage("Password required."),
  handleValidation,
];

const validateChangePassword = [
  body("currentPassword").isString().notEmpty().withMessage("Current password required."),
  body("newPassword").isString().withMessage("New password required."),
  handleValidation,
];

module.exports = { validateLogin, validateChangePassword };
