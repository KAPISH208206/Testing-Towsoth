const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

/**
 * Student User Model
 * Created by Admin only. Stores login credentials + profile.
 */
const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false, // never return password in queries by default
    },
    role: {
      type: String,
      enum: ["student"],
      default: "student",
    },
    // admin-panel display fields (used by AddStudentModal form)
    rollNo: {
      type: String,
      default: null,
    },
    phone: {
      type: String,
      default: null,
    },
    // which institution/batch this student belongs to
    institutionId: {
      type: String,
      default: null,
    },
    batchId: {
      type: String,
      default: null,
    },
    streamId: {
      type: String,
      default: null,
    },
    // profile extras
    avatar: {
      type: String,
      default: null,
    },
    // Coaching-style goal (only used where the institution shows rankings).
    targetRank: {
      type: String,
      default: null,
    },
    // The student's own target on the institution's grading scale (e.g. a
    // CGPA of 8.5, or 85%). The scale is stored with it so a later change of
    // grading scale can't turn an old target into a meaningless number.
    targetGrade: { type: Number, default: null },
    targetGradeScale: { type: String, default: null },
    stream: {
      type: String,
      default: null, // free-text track, e.g. an entrance exam for coaching students
    },
    focusModeEnabled: {
      type: Boolean,
      default: false,
    },
    // Per-student app preferences (Settings page). Validated in
    // studentPreferencesController; defaults applied when read.
    preferences: {
      motivationTone: { type: String, default: undefined },
      aiIntensity: { type: Number, default: undefined },
      language: { type: String, default: undefined },
      theme: { type: String, default: undefined },
      // One switch per kind of notification a student can receive
      // (utils/notify.js honours them).
      notifications: {
        assessments: { type: Boolean, default: undefined },
        marks: { type: Boolean, default: undefined },
        attendance: { type: Boolean, default: undefined },
        messages: { type: Boolean, default: undefined },
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Set only by a Super Admin. An institution admin can't clear it and
    // never sees it (their view just shows the account as Inactive).
    platformSuspended: { type: Boolean, default: false },
    manualRiskFlag: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
    // Access tokens issued before this instant are rejected (password change/reset, force logout).
    sessionsInvalidatedAt: { type: Date, default: null },
    // Set for admin-issued temporary passwords; cleared on first password change.
    mustChangePassword: { type: Boolean, default: false },
    // Self-service password recovery: only the SHA-256 hash of the emailed
    // token is stored, it is single-use, and it expires (see authController).
    passwordResetTokenHash: { type: String, select: false, default: null },
    passwordResetTokenExpiresAt: { type: Date, select: false, default: null },
    // Filled in by the student themself on the self-enrollment (joining
    // link) form. All optional — students created directly by Admin
    // (createStudent) never populate these, and that's fine.
    dateOfBirth: { type: Date, default: null },
    gender: { type: String, enum: ["male", "female", "other", null], default: null },
    address: { type: String, default: null },
    city: { type: String, default: null },
    state: { type: String, default: null },
    pincode: { type: String, default: null },
    guardianName: { type: String, default: null },
    guardianPhone: { type: String, default: null },
    previousQualification: { type: String, default: null },
  },
  { timestamps: true }
);

// Hash password before saving
studentSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare plain password with hashed password
studentSchema.methods.matchPassword = async function (plainPassword) {
  return await bcrypt.compare(plainPassword, this.password);
};

// batchId: the single most common filter across admin, faculty, and
// attendance/grading flows.
studentSchema.index({ batchId: 1 });
studentSchema.index({ streamId: 1 });
studentSchema.index({ institutionId: 1 });
// Was only protected against duplicate emails at the DB level — rollNo
// duplicates within the same batch relied entirely on the application-level
// findOne() pre-check in createStudent, which is vulnerable to a lost race
// between two simultaneous requests. This closes that gap for real.
studentSchema.index({ rollNo: 1, batchId: 1 }, { unique: true });
// Reset links are looked up by hash on an unauthenticated route.
studentSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

module.exports = mongoose.model("Student", studentSchema);
