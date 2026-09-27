const Student = require("../models/Student");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");

// Allowed values — keep in sync with the student app's PreferencesContext.
const TONES = ["calm", "competitive", "supportive"];
const LANGUAGES = ["en", "hinglish", "simple"];
const THEMES = ["light", "dark", "warm", "mono", "dim"];
// One per kind of notification students actually receive (see utils/notify.js).
const NOTIFICATION_KEYS = ["assessments", "marks", "attendance", "messages"];

const DEFAULTS = {
  motivationTone: "supportive",
  aiIntensity: 50,
  language: "en",
  theme: "light",
  notifications: { assessments: true, marks: true, attendance: true, messages: true },
};

// Stored preferences merged over the defaults; focus mode lives on the
// student record itself (the dashboard reads it too).
const shape = (student) => {
  const p = student.preferences || {};
  return {
    focusMode: !!student.focusModeEnabled,
    motivationTone: TONES.includes(p.motivationTone) ? p.motivationTone : DEFAULTS.motivationTone,
    aiIntensity: Number.isFinite(p.aiIntensity) ? p.aiIntensity : DEFAULTS.aiIntensity,
    language: LANGUAGES.includes(p.language) ? p.language : DEFAULTS.language,
    theme: THEMES.includes(p.theme) ? p.theme : DEFAULTS.theme,
    notifications: Object.fromEntries(
      NOTIFICATION_KEYS.map((k) => [k, typeof p.notifications?.[k] === "boolean" ? p.notifications[k] : DEFAULTS.notifications[k]])
    ),
  };
};

// GET /api/student/preferences
const getPreferences = async (req, res) => {
  try {
    const student = await Student.findById(req.user._id).select("preferences focusModeEnabled").lean();
    if (!student) return sendError(res, 404, "Student not found.");
    return sendSuccess(res, 200, "Preferences", { preferences: shape(student) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PUT /api/student/preferences — partial update; unknown keys are ignored,
// invalid values rejected.
const updatePreferences = async (req, res) => {
  try {
    const body = req.body || {};
    const set = {};
    if (body.focusMode !== undefined) {
      if (typeof body.focusMode !== "boolean") return sendError(res, 400, "focusMode must be true or false.");
      set.focusModeEnabled = body.focusMode;
    }
    if (body.motivationTone !== undefined) {
      if (!TONES.includes(body.motivationTone)) return sendError(res, 400, `motivationTone must be one of ${TONES.join(", ")}.`);
      set["preferences.motivationTone"] = body.motivationTone;
    }
    if (body.aiIntensity !== undefined) {
      const n = Number(body.aiIntensity);
      if (typeof body.aiIntensity !== "number" || !Number.isFinite(n) || n < 0 || n > 100) return sendError(res, 400, "aiIntensity must be a number from 0 to 100.");
      set["preferences.aiIntensity"] = Math.round(n);
    }
    if (body.language !== undefined) {
      if (!LANGUAGES.includes(body.language)) return sendError(res, 400, `language must be one of ${LANGUAGES.join(", ")}.`);
      set["preferences.language"] = body.language;
    }
    if (body.theme !== undefined) {
      if (!THEMES.includes(body.theme)) return sendError(res, 400, `theme must be one of ${THEMES.join(", ")}.`);
      set["preferences.theme"] = body.theme;
    }
    if (body.notifications !== undefined) {
      if (!body.notifications || typeof body.notifications !== "object" || Array.isArray(body.notifications)) {
        return sendError(res, 400, "notifications must be an object of true/false switches.");
      }
      for (const key of NOTIFICATION_KEYS) {
        const v = body.notifications[key];
        if (v === undefined) continue;
        if (typeof v !== "boolean") return sendError(res, 400, `notifications.${key} must be true or false.`);
        set[`preferences.notifications.${key}`] = v;
      }
    }
    if (!Object.keys(set).length) return sendError(res, 400, "No preference changes were provided.");

    const student = await Student.findByIdAndUpdate(req.user._id, { $set: set }, { new: true }).select("preferences focusModeEnabled").lean();
    if (!student) return sendError(res, 404, "Student not found.");
    return sendSuccess(res, 200, "Preferences saved", { preferences: shape(student) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getPreferences, updatePreferences };
