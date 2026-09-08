/**
 * sendSuccess — standard success response shape
 * { success: true, message, data }
 */
const sendSuccess = (res, statusCode = 200, message = "OK", data = {}) => {
  return res.status(statusCode).json({ success: true, message, data });
};

/**
 * sendError — standard error response shape
 * { success: false, message, errors? }
 */
const sendError = (res, statusCode = 500, message = "Something went wrong", errors = null) => {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
};

module.exports = { sendSuccess, sendError };
