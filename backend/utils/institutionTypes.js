// Kinds of education provider the platform serves — deliberately broad so
// any part of the education system can run on it. Keep in sync with
// frontend/src/services/institutionTypes.ts.
const INSTITUTION_TYPES = [
  "School",
  "College",
  "University",
  "Coaching Institute",
  "Training Institute",
  "Skill Development Centre",
  "Vocational Institute",
  "Online Academy",
  "Tutoring Centre",
  "Corporate Training",
  "Other",
];

/** Canonical type for any capitalisation ("university" → "University"); null if unknown. */
const normalizeInstitutionType = (value) => {
  if (typeof value !== "string") return null;
  const wanted = value.trim().toLowerCase();
  return INSTITUTION_TYPES.find((t) => t.toLowerCase() === wanted) || null;
};

module.exports = { INSTITUTION_TYPES, normalizeInstitutionType };
