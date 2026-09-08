const mongoose = require("mongoose");

const facultyRatingSchema = new mongoose.Schema({
  facultyId: { type: String, required: true }, studentId: { type: String, required: true },
  subjectId: { type: String, required: true }, academicYear: { type: String, required: true },
  institutionId: { type: String, default: null, index: true },
  teachingEffectiveness: { type: Number, min: 1, max: 5 }, knowledgeLevel: { type: Number, min: 1, max: 5 },
  communication: { type: Number, min: 1, max: 5 }, supportiveness: { type: Number, min: 1, max: 5 },
  overallRating: { type: Number, min: 1, max: 5 }, comments: String, submittedDate: String,
}, { timestamps: true });

const staffPerformanceSchema = new mongoose.Schema({
  staffId: { type: String, required: true }, evaluatorId: { type: String, required: true },
  institutionId: { type: String, default: null, index: true },
  period: { type: String, required: true }, productivity: { type: Number, min: 1, max: 5 },
  punctuality: { type: Number, min: 1, max: 5 }, teamwork: { type: Number, min: 1, max: 5 },
  initiative: { type: Number, min: 1, max: 5 }, overallScore: { type: Number, min: 1, max: 5 },
  comments: String, evaluatedDate: String,
}, { timestamps: true });

module.exports = {
  FacultyRating: mongoose.model("FacultyRating", facultyRatingSchema),
  StaffPerformance: mongoose.model("StaffPerformance", staffPerformanceSchema),
};
