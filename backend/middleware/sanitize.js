// Blocks MongoDB query-operator injection: a request body like
// { "email": { "$ne": null } } or a key such as "profile.$where" must never
// reach a query. Keys starting with "$" or containing "." are dropped from
// req.body and req.params (req.query is already flat — see the "simple"
// query parser in server.js). Legitimate payloads never use such keys.
const strip = (value, depth = 0) => {
  if (depth > 20 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => strip(v, depth + 1));
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".")) delete value[key];
    else value[key] = strip(value[key], depth + 1);
  }
  return value;
};

const sanitizeRequest = (req, res, next) => {
  if (req.body) strip(req.body);
  if (req.params) strip(req.params);
  next();
};

module.exports = { sanitizeRequest };
