const mongoose = require("mongoose");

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
 *
 * 5xx messages are never sent to the client verbatim: they can carry raw
 * database errors (collection/index names, duplicate-key values — which
 * for the refresh-token collection is a live token). The detail is logged
 * server-side instead.
 */
const sendError = (res, statusCode = 500, message = "Something went wrong", errors = null) => {
  if (statusCode >= 500) {
    const req = res.req;
    console.error(`[${statusCode}] ${req ? `${req.method} ${req.originalUrl}` : ""} → ${message}`);
    message = statusCode === 503 ? message : "Internal server error. Please try again.";
  }
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
};

/**
 * sendServerError — maps a caught exception to the right client response.
 * Validation / bad id / duplicate errors are the client's fault and get a
 * useful 4xx; anything else is a genuine 500 with a generic message.
 */
const sendServerError = (res, err) => {
  if (err instanceof mongoose.Error.ValidationError) {
    return sendError(res, 400, Object.values(err.errors).map((e) => e.message).join(", "));
  }
  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, `Invalid ${err.path === "_id" ? "id" : err.path}.`);
  }
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || "value";
    return sendError(res, 409, `A record with this ${field} already exists.`);
  }
  if (err && err.statusCode && err.statusCode < 500) {
    return sendError(res, err.statusCode, err.message);
  }
  return sendError(res, 500, err && err.stack ? err.stack : String(err));
};

module.exports = { sendSuccess, sendError, sendServerError };
