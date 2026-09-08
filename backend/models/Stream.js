const mongoose = require("mongoose");
const streamSchema = new mongoose.Schema({
  name: { type: String, required: true }, code: { type: String, required: true },
  programType: { type: String, enum: ["UG","PG","Diploma"], default: "UG" },
  duration: { type: Number, default: 4 },
  status: { type: String, enum: ["Active","Archived"], default: "Active" },
  createdDate: { type: String, default: () => new Date().toISOString().split("T")[0] },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });
module.exports = mongoose.model("Stream", streamSchema);
