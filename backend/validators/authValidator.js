const { body, validationResult } = require("express-validator");
const { sendError } = require("../utils/apiResponse");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 400, "Validation failed", errors.array());
  next();
};

const validateLogin = [
  body("identifier").optional().isString().trim().isLength({ min: 1, max: 254 }).withMessage("Email or User ID required."),
  body("email").optional().isString().trim().isLength({ min: 1, max: 254 }).withMessage("Email or User ID required."),
  body("password").isString().notEmpty().isLength({ max: 128 }).withMessage("Password required."),
  body().custom((value) => {
    if (!value.identifier && !value.email) throw new Error("Email or User ID required.");
    return true;
  }),
  handleValidation,
];

const validateChangePassword = [
  body("currentPassword").isString().notEmpty().withMessage("Current password required."),
  body("newPassword").isString().withMessage("New password required."),
  handleValidation,
];

module.exports = { validateLogin, validateChangePassword };
