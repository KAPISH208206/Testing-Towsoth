const crypto = require("crypto");

// Minimum policy for any password a person chooses (change-password,
// joining-link enrollment). Existing stored passwords are not re-validated.
const MIN_LENGTH = 8;

const validatePassword = (password) => {
  if (typeof password !== "string" || password.length < MIN_LENGTH) {
    return `Password must be at least ${MIN_LENGTH} characters.`;
  }
  if (password.length > 128) return "Password must be at most 128 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
};

// Temporary password for accounts created by someone else (admin creates
// student/faculty, super admin creates an institution admin or resets a
// password). Cryptographically random, satisfies validatePassword, and the
// account is flagged mustChangePassword so it only works until first login.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const generateTempPassword = () => {
  const bytes = crypto.randomBytes(12);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  // Guarantee at least one letter and one digit regardless of the draw.
  return `${out.slice(0, 10)}${ALPHABET[crypto.randomInt(0, 24)]}${crypto.randomInt(2, 10)}`;
};

module.exports = { validatePassword, generateTempPassword, MIN_LENGTH };
