const AIUsageLog = require("../models/AIUsageLog");

// Fire-and-forget: never let usage logging break the real AI call it's
// attached to. Failures are swallowed deliberately — this is a metrics
// side-effect, not a critical path.
const logAIUsage = (module, institutionId = null) => {
  AIUsageLog.create({ module, institutionId }).catch(() => {});
};

module.exports = { logAIUsage };
