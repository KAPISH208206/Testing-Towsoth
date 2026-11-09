// Startup configuration guard. In production the server refuses to boot
// with secrets that would let anyone forge tokens or log in with the
// documented default accounts. In development it only warns.

const PLACEHOLDER = /change_this|changeme|secret|example|placeholder/i;
const DOCUMENTED_DEFAULT_PASSWORDS = new Set(["SuperAdmin@123", "Admin@123"]);

const checkConfig = () => {
  const isProd = process.env.NODE_ENV === "production";
  const problems = [];

  for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
    const v = process.env[key] || "";
    if (v && (v.length < 32 || PLACEHOLDER.test(v))) problems.push(`${key} is a placeholder or shorter than 32 characters.`);
  }
  if (process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) {
    problems.push("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.");
  }
  for (const key of ["SUPER_ADMIN_PASSWORD", "MASTER_ADMIN_PASSWORD"]) {
    if (DOCUMENTED_DEFAULT_PASSWORDS.has(process.env[key])) problems.push(`${key} is the publicly documented default password.`);
  }
  if (isProd) {
    for (const key of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "APP_URL", "CLIENT_ORIGIN", "MONGO_URI"]) {
      if (!process.env[key]) problems.push(`${key} is required in production for institution invitations, password recovery, CORS and the database.`);
    }
    if (process.env.APP_URL && !/^https:\/\//i.test(process.env.APP_URL)) {
      problems.push("APP_URL must use HTTPS in production.");
    }
    if (process.env.CLIENT_ORIGIN && /^http:\/\//i.test(process.env.CLIENT_ORIGIN)) {
      problems.push("CLIENT_ORIGIN must use HTTPS in production.");
    }
  }

  if (!problems.length) return;
  const text = problems.map((p) => `   - ${p}`).join("\n");
  if (isProd) {
    console.error(`❌  Refusing to start in production with insecure configuration:\n${text}`);
    process.exit(1);
  }
  console.warn(`⚠️  Insecure configuration (allowed only because NODE_ENV is not production):\n${text}`);
};

module.exports = { checkConfig };
