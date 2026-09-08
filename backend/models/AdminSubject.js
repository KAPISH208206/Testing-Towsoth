const mongoose = require("mongoose");
const adminSubjectSchema = new mongoose.Schema({
  name: { type: String, required: true }, code: { type: String, required: true },
  streamId: String, batchId: { type: String, default: null },
  semester: { type: Number, default: 1 }, credits: { type: Number, default: 3 },
  type: { type: String, enum: ["Core","Elective","Lab"], default: "Core" },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });
module.exports = mongoose.model("AdminSubject", adminSubjectSchema);
