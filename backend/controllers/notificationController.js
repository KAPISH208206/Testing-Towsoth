const Notification = require("../models/Notification");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id.toString(), ...rest };
};

const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id.toString() })
      .sort({ createdAt: -1 })
      .limit(50);
    const unreadCount = await Notification.countDocuments({
      userId: req.user._id.toString(),
      readAt: null,
    });
    return sendSuccess(res, 200, "Notifications fetched", {
      notifications: notifications.map(toId),
      unreadCount,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id.toString() },
      { readAt: new Date() },
      { new: true }
    );
    if (!notification) return sendError(res, 404, "Notification not found.");
    return sendSuccess(res, 200, "Marked as read", { notification: toId(notification) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user._id.toString(), readAt: null },
      { readAt: new Date() }
    );
    return sendSuccess(res, 200, "All marked as read");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getNotifications, markAsRead, markAllAsRead };
