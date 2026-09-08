const mongoose = require("mongoose");

const timeSlotSchema = new mongoose.Schema({
  name: { type: String, required: true }, startTime: { type: String, required: true },
  endTime: { type: String, required: true }, order: { type: Number, default: 0 },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });

const timetableEntrySchema = new mongoose.Schema({
  batchId: { type: String, required: true }, subjectId: { type: String, required: true },
  facultyId: { type: String, required: true },
  institutionId: { type: String, default: null, index: true },
  dayOfWeek: { type: String, enum: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"], required: true },
  timeSlotId: { type: String, required: true }, room: String,
  semester: { type: Number, default: 1 }, academicYear: { type: String, default: "2024-25" },
}, { timestamps: true });

module.exports = {
  TimeSlot: mongoose.model("TimeSlot", timeSlotSchema),
  TimetableEntry: mongoose.model("TimetableEntry", timetableEntrySchema),
};
