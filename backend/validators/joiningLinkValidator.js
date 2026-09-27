const { body, validationResult } = require("express-validator");
const { sendError } = require("../utils/apiResponse");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 400, "Validation failed", errors.array());
  next();
};

const validateCreateJoiningLink = [
  body("name").trim().notEmpty().withMessage("Student name is required."),
  body("rollNo").trim().notEmpty().withMessage("Roll number is required."),
  body("streamId").trim().notEmpty().withMessage("Stream is required."),
  body("batchId").trim().notEmpty().withMessage("Batch is required."),
  body("email").optional({ checkFalsy: true }).trim().isEmail().withMessage("Invalid email address."),
  body("phone")
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[0-9]{10}$/)
    .withMessage("Phone must be a 10-digit number."),
  handleValidation,
];

const validateJoinSubmit = [
  // Strength policy (length, letter + digit) is enforced in the controller
  // via utils/passwordPolicy, the same rule as change-password.
  body("password").isString().withMessage("Password is required."),
  body("personalEmail").optional({ checkFalsy: true }).trim().isEmail().withMessage("Invalid email address."),
  body("phone")
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[0-9]{10}$/)
    .withMessage("Phone must be a 10-digit number."),
  body("guardianPhone")
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[0-9]{10}$/)
    .withMessage("Guardian phone must be a 10-digit number."),
  body("gender").optional({ checkFalsy: true }).isIn(["male", "female", "other"]).withMessage("Invalid gender value."),
  body("dateOfBirth").optional({ checkFalsy: true }).isISO8601().withMessage("Invalid date of birth."),
  body("pincode").optional({ checkFalsy: true }).trim().isLength({ max: 10 }).withMessage("Invalid pincode."),
  handleValidation,
];

module.exports = { validateCreateJoiningLink, validateJoinSubmit };
