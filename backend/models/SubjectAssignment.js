const mongoose = require("mongoose");
const subjectAssignmentSchema = new mongoose.Schema({
  subjectId: { type: String, required: true }, facultyId: { type: String, required: true },
  batchId: { type: String, required: true }, streamId: { type: String, required: true },
  semester: { type: Number, default: 1 }, academicYear: { type: String, default: "2024-25" },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });

// facultyId: every faculty dashboard/subjects/students/assessments load
// starts with SubjectAssignment.find({ facultyId }) — the hottest query
// path in the whole faculty module.
subjectAssignmentSchema.index({ facultyId: 1 });
subjectAssignmentSchema.index({ batchId: 1 });
subjectAssignmentSchema.index({ subjectId: 1, facultyId: 1, batchId: 1 }, { unique: true });

module.exports = mongoose.model("SubjectAssignment", subjectAssignmentSchema);
