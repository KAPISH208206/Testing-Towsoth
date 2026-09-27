const Institution = require("../models/Institution");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");

const HEX = /^#[0-9a-f]{6}$/i;
// Raster images only — an SVG data URL can carry script.
const DATA_LOGO = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
const MAX_DATA_LOGO_CHARS = 700 * 1024; // ~500 KB image
const POSITIONS = ["center", "bottom-right", "bottom-left"];

const validate = (b) => {
  const out = {};
  const str = (key, max) => {
    if (b[key] === undefined) return null;
    if (typeof b[key] !== "string" || b[key].length > max) return `${key} must be text of at most ${max} characters.`;
    out[key] = b[key].trim();
    return null;
  };
  const errors = [
    str("displayName", 80),
    str("tagline", 120),
  ];
  for (const key of ["primaryColor", "secondaryColor"]) {
    if (b[key] === undefined) continue;
    if (b[key] === "" && key === "secondaryColor") { out[key] = ""; continue; }
    if (typeof b[key] !== "string" || !HEX.test(b[key])) errors.push(`${key} must be a colour like #1d4ed8.`);
    else out[key] = b[key].toLowerCase();
  }
  if (b.logoUrl !== undefined) {
    const v = b.logoUrl === null ? "" : b.logoUrl;
    if (typeof v !== "string") errors.push("logoUrl must be text.");
    else if (v && !/^https:\/\/[^\s]+$/i.test(v) && !(DATA_LOGO.test(v) && v.length <= MAX_DATA_LOGO_CHARS)) {
      errors.push("Logo must be an https:// image URL or a PNG/JPEG/WebP image under 500 KB.");
    } else out.logoUrl = v;
  }
  for (const key of ["watermarkEnabled", "footerEnabled", "footerShowCopyright", "footerShowTagline"]) {
    if (b[key] === undefined) continue;
    if (typeof b[key] !== "boolean") errors.push(`${key} must be true or false.`);
    else out[key] = b[key];
  }
  if (b.watermarkPosition !== undefined) {
    if (!POSITIONS.includes(b.watermarkPosition)) errors.push(`watermarkPosition must be one of ${POSITIONS.join(", ")}.`);
    else out.watermarkPosition = b.watermarkPosition;
  }
  if (b.watermarkOpacity !== undefined) {
    const n = Number(b.watermarkOpacity);
    if (!Number.isFinite(n) || n < 0 || n > 0.3) errors.push("watermarkOpacity must be between 0 and 0.3.");
    else out.watermarkOpacity = n;
  }
  return { errors: errors.filter(Boolean), updates: out };
};

// PUT /api/admin/institution/branding
// An institution admin updates their own institution's branding (the
// Institution document, so every admin and device sees the same thing).
const updateBranding = async (req, res) => {
  try {
    if (!req.user?.institutionId) {
      return sendError(res, 400, "This account isn't linked to an institution, so there is no institution branding to update.");
    }
    const institution = await Institution.findById(req.user.institutionId);
    if (!institution) return sendError(res, 404, "Institution not found.");

    const { errors, updates } = validate(req.body || {});
    if (errors.length) return sendError(res, 400, errors.join(" "));
    if (!Object.keys(updates).length) return sendError(res, 400, "No branding changes were provided.");

    const changed = Object.keys(updates).filter((k) => institution.branding?.[k] !== updates[k]);
    Object.assign(institution.branding, updates);
    institution.modifiedBy = req.user.name;
    await institution.save();

    await recordAudit({
      req,
      action: "institution.branding_updated",
      resource: "Institution",
      resourceId: institution._id,
      details: changed.length ? `Updated branding: ${changed.join(", ")}` : "Saved branding (no changes)",
    });

    return sendSuccess(res, 200, "Branding updated", { branding: institution.branding });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { updateBranding };
