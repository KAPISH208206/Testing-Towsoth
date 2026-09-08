const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema({
  title: { type: String, required: true }, studentId: { type: String, required: true },
  type: { type: String, enum: ["Academic","Industry-based","Capstone"], default: "Academic" },
  status: { type: String, enum: ["In Progress","Completed","Abandoned"], default: "In Progress" },
  startDate: String, endDate: String, evaluationScore: Number, description: String,
}, { timestamps: true });

const researchPaperSchema = new mongoose.Schema({
  title: { type: String, required: true }, studentId: { type: String, required: true },
  authorshipStatus: { type: String, enum: ["None","Co-author","First author"], default: "None" },
  publicationLevel: { type: String, enum: ["None","College","National","International"], default: "None" },
  publicationDate: String, journalName: String,
}, { timestamps: true });

const patentSchema = new mongoose.Schema({
  title: { type: String, required: true }, studentId: { type: String, required: true },
  status: { type: String, enum: ["None","Filed","Published","Granted"], default: "None" },
  filedDate: String, grantedDate: String, patentNumber: String,
}, { timestamps: true });

const innovationSchema = new mongoose.Schema({
  studentId: { type: String, required: true }, eventName: { type: String, required: true },
  participated: { type: Boolean, default: true }, date: { type: String, required: true }, award: String,
}, { timestamps: true });

module.exports = {
  Project: mongoose.model("Project", projectSchema),
  ResearchPaper: mongoose.model("ResearchPaper", researchPaperSchema),
  Patent: mongoose.model("Patent", patentSchema),
  InnovationParticipation: mongoose.model("InnovationParticipation", innovationSchema),
};
