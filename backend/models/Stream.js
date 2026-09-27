const mongoose = require("mongoose");
const { ALL_PROGRAM_TYPES } = require("../utils/institutionTemplates");
// A programme / class / course, depending on the institution's template.
// programType is checked against the institution's own template on write;
// duration is in the template's unit (years or months).
const streamSchema = new mongoose.Schema({
  name: { type: String, required: true }, code: { type: String, required: true },
  programType: { type: String, enum: ALL_PROGRAM_TYPES, default: "UG" },
  duration: { type: Number, default: 4, min: 0 },
  status: { type: String, enum: ["Active","Archived"], default: "Active" },
  createdDate: { type: String, default: () => new Date().toISOString().split("T")[0] },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });
module.exports = mongoose.model("Stream", streamSchema);
