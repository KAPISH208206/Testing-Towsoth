const mongoose = require("mongoose");
const assessmentMarkSchema = new mongoose.Schema({
  assessmentId: { type: String, required: true }, studentId: { type: String, required: true },
  marksObtained: { type: Number, required: true }, submittedDate: String, feedback: String,
}, { timestamps: true });
assessmentMarkSchema.index({ assessmentId: 1, studentId: 1 }, { unique: true });
module.exports = mongoose.model("AssessmentMark", assessmentMarkSchema);
