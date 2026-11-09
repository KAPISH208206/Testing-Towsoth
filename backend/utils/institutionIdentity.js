const crypto = require("crypto");

const slugify = (value) => String(value || "")
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "")
  .slice(0, 48) || "institution";

const abbreviation = (value) => {
  const words = String(value || "").toUpperCase().match(/[A-Z0-9]+/g) || [];
  const compact = words.map((word) => word[0]).join("");
  return (compact || "INST").slice(0, 3).padEnd(3, "X");
};

const createActivationToken = () => crypto.randomBytes(32).toString("hex");

const hashActivationToken = (token) => crypto
  .createHash("sha256")
  .update(String(token))
  .digest("hex");

const appBaseUrl = () => (process.env.APP_URL || (process.env.CLIENT_ORIGIN || "http://localhost:3000").split(",")[0])
  .trim()
  .replace(/\/$/, "");

const institutionLoginUrl = (slug) => `${appBaseUrl()}/login/${slug}`;

// Public activation/reset links carry the institution slug so the page can
// show the institution's own name and colours before the user signs in.
const institutionActionUrl = (path, token, slug) => {
  const base = `${appBaseUrl()}${path}/${token}`;
  return slug ? `${base}?institution=${encodeURIComponent(slug)}` : base;
};

const createInstitutionAdminUserId = async (Admin, institutionName) => {
  const prefix = abbreviation(institutionName);
  let sequence = 1;
  let userId;
  do {
    userId = `TOW-${prefix}-ADM-${String(sequence++).padStart(3, "0")}`;
  } while (await Admin.exists({ institutionUserId: userId }));
  return userId;
};

module.exports = {
  slugify,
  abbreviation,
  createActivationToken,
  hashActivationToken,
  appBaseUrl,
  institutionLoginUrl,
  institutionActionUrl,
  createInstitutionAdminUserId,
};
