const Institution = require("../models/Institution");
const { institutionProfile } = require("./institutionTemplates");

// Template + academic policy for the requester's own institution. An
// account without an institution gets the neutral "general" template.
const loadInstitutionProfile = async (institutionId) => {
  const institution = institutionId
    ? await Institution.findById(institutionId).select("type academicPolicy").lean()
    : null;
  return institutionProfile(institution);
};

module.exports = { loadInstitutionProfile };
