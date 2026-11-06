const Institution = require("../models/Institution");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");

const getPublicInstitution = async (req, res) => {
  try {
    const institution = await Institution.findOne({ slug: String(req.params.slug).toLowerCase(), status: { $ne: "archived" } })
      .select("name slug status branding tagline")
      .lean();
    if (!institution) return sendError(res, 404, "Institution login page not found.");
    return sendSuccess(res, 200, "Institution branding", {
      institution: {
        name: institution.branding?.displayName || institution.name,
        legalName: institution.name,
        slug: institution.slug,
        tagline: institution.branding?.tagline || institution.tagline || "",
        branding: institution.branding || {},
      },
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getPublicInstitution };
