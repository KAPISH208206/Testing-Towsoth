const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Admin = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");

const MODEL_BY_ROLE = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };

// Login looks an email up across every role collection in a fixed order,
// so the same email in two collections would make one account impossible
// to log into. Every account-creating path checks all four.
const findAccountByEmail = async (email) => {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;
  for (const [role, Model] of Object.entries(MODEL_BY_ROLE)) {
    const doc = await Model.findOne({ email: normalized }).select("_id");
    if (doc) return { role, id: doc._id.toString() };
  }
  return null;
};

const isValidEmail = (email) => typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.length <= 254;

// An account is usable only if its institution hasn't switched it off AND
// the platform hasn't suspended it.
const isAccountBlocked = (user) => !user?.isActive || !!user?.platformSuspended;

module.exports = { MODEL_BY_ROLE, findAccountByEmail, isValidEmail, isAccountBlocked };
