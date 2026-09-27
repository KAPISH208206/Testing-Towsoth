const { sendError, sendServerError } = require("../utils/apiResponse");

/**
 * globalErrorHandler
 * Catches any error thrown inside route handlers (or passed to next(err)).
 * Must be registered LAST in Express middleware chain.
 */
// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, next) => {
  // Malformed JSON body (express.json) / oversized payload
  if (err.type === "entity.parse.failed") return sendError(res, 400, "Request body is not valid JSON.");
  if (err.type === "entity.too.large") return sendError(res, 413, "Request body is too large.");
  // CORS rejection from the cors() origin callback
  if (err.message && err.message.startsWith("CORS:")) return sendError(res, 403, "Origin not allowed.");
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") return sendError(res, 401, "Invalid token.");
  return sendServerError(res, err);
};

/**
 * notFound
 * Handles any request to an unknown route.
 */
const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
};

module.exports = { globalErrorHandler, notFound };
