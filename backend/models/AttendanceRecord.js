const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    subjectId: { type: String, required: true },
    batchId: { type: String, required: true },
    date: { type: String, required: true },
    status: {
      type: String,
      enum: ["Present", "Absent", "Late", "Excused"],
      default: "Present",
    },
    markedById: { type: String, default: null },
  },
  { timestamps: true }
);

attendanceSchema.index({ studentId: 1, date: 1 });
attendanceSchema.index({ batchId: 1, date: 1 });

module.exports = mongoose.model("AttendanceRecord", attendanceSchema);
