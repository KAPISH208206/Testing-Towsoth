const Notification = require("../models/Notification");

/**
 * notify — the single entry point every part of the backend uses to create
 * a notification. Never throws — a failed notification write should never
 * block the real action that triggered it.
 */
async function notify({ userId, userRole, type, title, body = "", link = null }) {
  try {
    await Notification.create({ userId: String(userId), userRole, type, title, body, link });
  } catch (err) {
    console.error("[notify] failed to create notification:", err.message);
  }
}

/** Same as notify(), but for many recipients at once. */
async function notifyMany(recipients, { type, title, body = "", link = null }) {
  await Promise.all(
    recipients.map((r) => notify({ userId: r.userId, userRole: r.userRole, type, title, body, link }))
  );
}

module.exports = { notify, notifyMany };
