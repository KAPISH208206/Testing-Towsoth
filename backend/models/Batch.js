const mongoose = require("mongoose");
const batchSchema = new mongoose.Schema({
  name: { type: String, required: true }, streamId: { type: String, required: true },
  academicYear: String, startYear: Number, endYear: Number, section: String,
  capacity: { type: Number, default: 60 },
  status: { type: String, enum: ["Active","Completed","Archived"], default: "Active" },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });
module.exports = mongoose.model("Batch", batchSchema);
