const Institution = require("../models/Institution");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const { loadInstitutionProfile } = require("../utils/institutionProfile");
const { institutionProfile, validateAcademicPolicy, templateCatalog } = require("../utils/institutionTemplates");
const { describeScale, GRADING_SCALE_IDS } = require("../utils/grading");

// GET /api/institution/profile
// The caller's own institution template (terminology, structure, which
// student features apply) and its academic policy (grading scale with its
// bands, pass mark, minimum attendance, rankings). Only ever the caller's
// own institution — there is no id parameter to point elsewhere.
const getProfile = async (req, res) => {
  try {
    const profile = await loadInstitutionProfile(req.user?.institutionId);
    return sendSuccess(res, 200, "Institution profile", profile);
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PUT /api/admin/institution/academic-policy
// Body: any of { gradingScale, passPercentage, attendanceMinimum, showRankings }.
// The institution admin sets their own academic rules within the template
// their institution type selects.
const updateAcademicPolicy = async (req, res) => {
  try {
    if (!req.user?.institutionId) {
      return sendError(res, 400, "This account isn't linked to an institution, so there is no academic policy to update.");
    }
    const { policy, error } = validateAcademicPolicy(req.body);
    if (error) return sendError(res, 400, error);

    const institution = await Institution.findById(req.user.institutionId);
    if (!institution) return sendError(res, 404, "Institution profile not set up yet.");

    const before = institutionProfile(institution.toObject()).academicPolicy;
    for (const [key, value] of Object.entries(policy)) institution.set(`academicPolicy.${key}`, value);
    await institution.save();
    const profile = institutionProfile(institution.toObject());

    const changes = Object.keys(policy)
      .filter((key) => before[key] !== profile.academicPolicy[key])
      .map((key) => `${key}: ${before[key]} → ${profile.academicPolicy[key]}`);
    await recordAudit({
      req,
      action: "institution.academic_policy_updated",
      resource: "Institution",
      resourceId: institution._id,
      details: changes.length ? `Academic policy changed (${changes.join(", ")})` : "Academic policy saved (no changes)",
    });
    return sendSuccess(res, 200, "Academic policy updated", profile);
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/super-admin/templates
// What each institution type gets, for choosing a type when setting up or
// editing an institution.
const getTemplateCatalog = async (req, res) => {
  try {
    return sendSuccess(res, 200, "Institution templates", {
      templates: templateCatalog(),
      gradingScales: GRADING_SCALE_IDS.map(describeScale),
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getProfile, updateAcademicPolicy, getTemplateCatalog };
