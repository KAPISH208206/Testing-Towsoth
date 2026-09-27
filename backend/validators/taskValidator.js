const { body } = require("express-validator");
const { validationResult } = require("express-validator");
const { sendError } = require("../utils/apiResponse");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(res, 400, "Validation failed", errors.array());
  }
  next();
};

const validateCreateTask = [
  body("title").trim().notEmpty().withMessage("Task title is required."),
  body("dueDate")
    .notEmpty()
    .withMessage("Due date is required.")
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage("dueDate must be in YYYY-MM-DD format."),
  body("type")
    .optional()
    .isIn(["study", "practice", "revision", "assignment", "test", "deadline", "personal"])
    .withMessage("Invalid task type."),
  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Invalid priority."),
  body("status")
    .optional()
    .isIn(["pending", "in-progress", "completed"])
    .withMessage("Invalid status."),
  handleValidation,
];

const validateUpdateTask = [
  body("title").optional().trim().notEmpty().withMessage("Title cannot be empty."),
  body("status")
    .optional()
    .isIn(["pending", "in-progress", "completed"])
    .withMessage("Invalid status."),
  body("priority")
    .optional()
    .isIn(["low", "medium", "high"])
    .withMessage("Invalid priority."),
  handleValidation,
];

module.exports = { validateCreateTask, validateUpdateTask };
