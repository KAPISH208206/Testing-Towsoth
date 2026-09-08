const { body, validationResult } = require("express-validator");
const { sendError } = require("../utils/apiResponse");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 400, "Validation failed", errors.array());
  next();
};

const validateSubmitTest = [
  body("testName").trim().notEmpty().withMessage("Test name is required."),
  body("subjectName").trim().notEmpty().withMessage("Subject name is required."),
  body("score")
    .isFloat({ min: 0, max: 100 })
    .withMessage("Score must be between 0 and 100."),
  body("testType")
    .optional()
    .isIn(["recursive", "mock", "chapter"])
    .withMessage("Invalid test type."),
  body("topicBreakdown").optional().isArray(),
  body("weakConcepts").optional().isArray(),
  handleValidation,
];

module.exports = { validateSubmitTest };
