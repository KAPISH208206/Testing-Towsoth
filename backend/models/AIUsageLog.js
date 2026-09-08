const mongoose = require("mongoose");

const aiUsageLogSchema = new mongoose.Schema(
  {
    module: { type: String, required: true }, // "faculty-ai-assistant" | "career-insights" | "analytics-insights"
    institutionId: { type: String, default: null, index: true },
  },
  { timestamps: true }
);

aiUsageLogSchema.index({ module: 1, createdAt: -1 });

module.exports = mongoose.model("AIUsageLog", aiUsageLogSchema);
