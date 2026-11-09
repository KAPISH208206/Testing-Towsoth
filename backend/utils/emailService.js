const nodemailer = require("nodemailer");

let transporter = null;
const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
};

// Everything interpolated into an email body comes from user-entered data
// (names, institution names), so it is HTML-escaped.
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
const unesc = (v) => v.replace(/&(amp|lt|gt|quot|#39);/g, (m) => Object.keys(ESCAPES).find((k) => ESCAPES[k] === m));

// Public URL of the frontend (first CLIENT_ORIGIN entry) for links in emails.
const appUrl = () => (process.env.APP_URL || (process.env.CLIENT_ORIGIN || "http://localhost:3000").split(",")[0]).trim().replace(/\/$/, "");

// Test-only mail sink. When the e2e suite runs the backend with NODE_ENV=test
// and TEST_MAIL_LOG=<file>, messages are appended to that file instead of
// being sent, so the suite can follow real activation and reset links without
// printing tokens into application logs. Inert in every other environment.
const fs = require("fs");
const recordTestMail = ({ to, subject, html }) => {
  if (process.env.NODE_ENV !== "test" || !process.env.TEST_MAIL_LOG) return false;
  try {
    fs.appendFileSync(process.env.TEST_MAIL_LOG, `${JSON.stringify({ to, subject, html, at: Date.now() })}\n`);
    return true;
  } catch (err) {
    console.error(`📧  Test mailbox write failed: ${err.message}`);
    return false;
  }
};

const sendEmail = async ({ to, subject, html, redactDev = false }) => {
  if (recordTestMail({ to, subject, html })) return { success: true, test: true };
  const transport = getTransporter();
  if (!transport) {
    if (process.env.NODE_ENV === "production") {
      console.error(`📧  SMTP is not configured — email to ${to} ("${subject}") was NOT sent.`);
      return { success: false, error: "SMTP not configured" };
    }
    // Development only: print the whole message as plain text, so
    // temporary passwords and links are actually usable locally.
    console.log("\n📧  [EMAIL — DEV MODE, not sent]");
    console.log(`   To     : ${to}`);
    console.log(`   Subject: ${subject}`);
    if (redactDev) {
      console.log("   Body   : [redacted — configure SMTP to deliver securely]");
    } else {
      const text = unesc(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
      console.log(`   Body   : ${text}`);
    }
    console.log();
    return { success: true, dev: true };
  }
  try {
    const info = await transport.sendMail({ from: `"${process.env.SMTP_FROM_NAME || "Towsoth Edu"}" <${process.env.SMTP_USER}>`, to, subject, html });
    console.log(`📧  Email sent to ${to} — MessageId: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error(`📧  Email failed to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
};

const sendWelcomeEmail = async ({ name, email, password, role = "student", institutionName = "Towsoth Edu" }) => {
  const panelUrl = appUrl();
  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
  const html = `<!DOCTYPE html><html><body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f9fafb; padding: 20px;">
    <div style="background: white; border: 1px solid #e5e7eb; padding: 32px;">
      <h1 style="color: #111827; font-size: 22px; margin-bottom: 4px;">${esc(institutionName)}</h1>
      <p style="color: #6b7280; font-size: 13px; margin-bottom: 32px;">Your ${roleLabel} Account Is Ready</p>
      <p style="color: #374151; font-size: 15px;">Hello <strong>${esc(name)}</strong>,</p>
      <p style="color: #374151; font-size: 14px; line-height: 1.6;">Your ${roleLabel.toLowerCase()} account has been created on the <strong>${esc(institutionName)}</strong> learning platform.</p>
      <div style="background: #f3f4f6; border: 1px solid #e5e7eb; padding: 20px; margin: 24px 0;">
        <p style="margin: 0 0 8px; font-size: 13px; color: #6b7280; text-transform: uppercase;">Your Login Credentials</p>
        <table style="width: 100%; font-size: 14px;">
          <tr><td style="color: #6b7280; padding: 4px 0;">Email</td><td style="color: #111827; font-weight: bold;">${esc(email)}</td></tr>
          <tr><td style="color: #6b7280; padding: 4px 0;">Password</td><td style="color: #111827; font-weight: bold;">${esc(password)}</td></tr>
          <tr><td style="color: #6b7280; padding: 4px 0;">Portal</td><td><a href="${panelUrl}" style="color: #1d4ed8;">${panelUrl}</a></td></tr>
        </table>
      </div>
      <p style="color: #dc2626; font-size: 13px;">⚠️ Please change your password after your first login.</p>
      <a href="${panelUrl}" style="display: inline-block; background: #111827; color: white; padding: 12px 24px; text-decoration: none; font-size: 14px; margin-top: 16px;">Login to ${esc(institutionName)} →</a>
    </div></body></html>`;
  return sendEmail({ to: email, subject: `Welcome to ${institutionName} — Your ${roleLabel} Account`, html });
};

const sendPasswordResetEmail = async ({ name, email, newPassword }) => {
  const html = `<!DOCTYPE html><html><body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: white; border: 1px solid #e5e7eb; padding: 32px;">
      <h2 style="color: #111827;">Password Reset — Towsoth Edu</h2>
      <p>Hello <strong>${esc(name)}</strong>,</p>
      <p>Your password has been reset by an administrator.</p>
      <div style="background: #f3f4f6; border: 1px solid #e5e7eb; padding: 16px; margin: 16px 0;">
        <p style="margin: 0;"><strong>New Password:</strong> ${esc(newPassword)}</p>
      </div>
      <p style="color: #dc2626; font-size: 13px;">Please log in and change this password immediately.</p>
    </div></body></html>`;
  return sendEmail({ to: email, subject: "Password Reset — Towsoth Edu", html });
};

const sendJoiningLinkEmail = async ({ name, email, joiningUrl, institutionName = "Towsoth Edu" }) => {
  const html = `<!DOCTYPE html><html><body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f9fafb; padding: 20px;">
    <div style="background: white; border: 1px solid #e5e7eb; padding: 32px;">
      <h1 style="color: #111827; font-size: 22px; margin-bottom: 4px;">${esc(institutionName)}</h1>
      <p style="color: #6b7280; font-size: 13px; margin-bottom: 32px;">Complete Your Enrollment</p>
      <p style="color: #374151; font-size: 15px;">Hello <strong>${esc(name)}</strong>,</p>
      <p style="color: #374151; font-size: 14px; line-height: 1.6;">You've been invited to join <strong>${esc(institutionName)}</strong>. Use the secure link below to set your password and complete your enrollment.</p>
      <a href="${esc(joiningUrl)}" style="display: inline-block; background: #111827; color: white; padding: 12px 24px; text-decoration: none; font-size: 14px; margin: 20px 0;">Complete Enrollment →</a>
      <p style="color: #9ca3af; font-size: 12px;">This link is single-use and will expire. If it stops working, ask your institution to send you a new one.</p>
    </div></body></html>`;
  return sendEmail({ to: email, subject: `${institutionName} — Complete Your Enrollment`, html });
};

const sendInstitutionAdminInvitation = async ({ name, email, userId, institutionName, loginUrl, activationUrl, branding }) => {
  const primaryColor = esc(branding?.primaryColor || "#1d4ed8");
  const html = `<!DOCTYPE html><html><body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f9fafb; padding: 20px;">
    <div style="background: white; border: 1px solid #e5e7eb; padding: 32px;">
      <h1 style="color: ${primaryColor}; font-size: 22px; margin-bottom: 4px;">${esc(institutionName)}</h1>
      <p style="color: #6b7280; font-size: 13px; margin-bottom: 32px;">Institution administrator invitation</p>
      <p style="color: #374151; font-size: 15px;">Hello <strong>${esc(name)}</strong>,</p>
      <p style="color: #374151; font-size: 14px; line-height: 1.6;">Your administrator account for <strong>${esc(institutionName)}</strong> is ready. Activate it to create your password.</p>
      <div style="background: #f3f4f6; border: 1px solid #e5e7eb; padding: 20px; margin: 24px 0;">
        <p style="margin: 0 0 8px; font-size: 13px; color: #6b7280; text-transform: uppercase;">Account details</p>
        <p style="margin: 6px 0;">User ID: <strong>${esc(userId)}</strong></p>
        <p style="margin: 6px 0;">Email: <strong>${esc(email)}</strong></p>
        <p style="margin: 6px 0;">Login: <a href="${esc(loginUrl)}">${esc(loginUrl)}</a></p>
      </div>
      <a href="${esc(activationUrl)}" style="display: inline-block; background: ${primaryColor}; color: white; padding: 12px 24px; text-decoration: none; font-size: 14px; margin-top: 16px;">Activate account</a>
      <p style="color: #9ca3af; font-size: 12px; margin-top: 24px;">This single-use link expires in 48 hours. Never share it.</p>
      <p style="color: #9ca3af; font-size: 11px; margin-top: 28px;">Powered by Towsoth</p>
    </div></body></html>`;
  return sendEmail({ to: email, subject: `${institutionName} — Activate your administrator account`, html, redactDev: true });
};

// Self-service recovery for institution administrators, faculty and students.
// The link carries a single-use token; the email service never logs it in a
// deployed environment (redactDev).
const sendPasswordResetLinkEmail = async ({ name, email, institutionName, resetUrl, branding, audience = "account" }) => {
  const primaryColor = esc(branding?.primaryColor || "#1d4ed8");
  const audienceLabel = audience === "administrator" ? "administrator" : audience;
  const html = `<!DOCTYPE html><html><body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: white; border: 1px solid #e5e7eb; padding: 32px;">
      <h1 style="color: ${primaryColor}; font-size: 22px;">${esc(institutionName)}</h1>
      <p>Hello <strong>${esc(name)}</strong>,</p>
      <p>We received a request to reset the password for your ${esc(audienceLabel)} account. Use the secure link below to choose a new password.</p>
      <a href="${esc(resetUrl)}" style="display:inline-block;background:${primaryColor};color:white;padding:12px 24px;text-decoration:none;">Reset password</a>
      <p style="color:#9ca3af;font-size:12px;margin-top:24px;">This single-use link expires in one hour. If you did not request this, ignore this email — your password has not changed.</p>
      <p style="color:#9ca3af;font-size:11px;">Powered by Towsoth</p>
    </div></body></html>`;
  return sendEmail({ to: email, subject: `${institutionName} — Reset your ${audienceLabel} password`, html, redactDev: true });
};

module.exports = { appUrl, sendEmail, sendWelcomeEmail, sendPasswordResetEmail, sendJoiningLinkEmail, sendInstitutionAdminInvitation, sendPasswordResetLinkEmail };
