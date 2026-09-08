const Message = require("../models/Message");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Admin = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");
const { notify } = require("../utils/notify");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const ROLE_MODELS = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id.toString(), ...rest };
};

// Resolves otherUserName for threads where the current user sent every
// message so far (so the other party's real name was never captured on
// any message we have) — without this, a thread the current user started
// shows the other participant's raw id until they reply at least once.
const resolveMissingNames = async (threads) => {
  const byRole = {};
  for (const t of threads) {
    if (t.otherUserName) continue;
    (byRole[t.otherUserRole] ??= []).push(t.otherUserId);
  }
  const lookups = await Promise.all(
    Object.entries(byRole).map(async ([role, ids]) => {
      const Model = ROLE_MODELS[role];
      if (!Model) return [];
      const docs = await Model.find({ _id: { $in: ids } }).select("name");
      return docs.map((d) => [d._id.toString(), d.name]);
    })
  );
  const nameById = new Map(lookups.flat());
  for (const t of threads) {
    if (!t.otherUserName) t.otherUserName = nameById.get(t.otherUserId) || null;
  }
  return threads;
};

const getThreads = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const messages = await Message.find({
      $or: [{ senderId: userId }, { recipientId: userId }],
    }).sort({ createdAt: -1 });

    const threadMap = new Map();
    for (const m of messages) {
      if (!threadMap.has(m.threadId)) {
        const otherIsSender = m.senderId === userId;
        threadMap.set(m.threadId, {
          threadId: m.threadId,
          otherUserId: otherIsSender ? m.recipientId : m.senderId,
          otherUserRole: otherIsSender ? m.recipientRole : m.senderRole,
          otherUserName: otherIsSender ? null : m.senderName,
          lastMessage: m.body,
          lastMessageAt: m.createdAt,
          unreadCount: 0,
        });
      }
      const thread = threadMap.get(m.threadId);
      if (!m.readAt && m.recipientId === userId) thread.unreadCount++;
    }

    const threads = await resolveMissingNames(Array.from(threadMap.values()));
    return sendSuccess(res, 200, "Threads fetched", { threads });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const getThreadMessages = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const messages = await Message.find({ threadId: req.params.threadId }).sort({ createdAt: 1 });

    const isParticipant = messages.some((m) => m.senderId === userId || m.recipientId === userId);
    if (messages.length > 0 && !isParticipant) {
      return sendError(res, 403, "You are not part of this conversation.");
    }

    await Message.updateMany(
      { threadId: req.params.threadId, recipientId: userId, readAt: null },
      { readAt: new Date() }
    );

    return sendSuccess(res, 200, "Messages fetched", { messages: messages.map(toId) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const sendMessage = async (req, res) => {
  try {
    const { recipientId, recipientRole, body } = req.body;
    if (!recipientId || !recipientRole || !body?.trim()) {
      return sendError(res, 400, "recipientId, recipientRole, and body are required.");
    }

    const senderId = req.user._id.toString();
    const threadId = Message.buildThreadId(senderId, recipientId);

    const message = await Message.create({
      threadId,
      senderId,
      senderRole: req.userRole,
      senderName: req.user.name,
      recipientId,
      recipientRole,
      body: body.trim(),
    });

    await notify({
      userId: recipientId,
      userRole: recipientRole,
      type: "message.received",
      title: `New message from ${req.user.name}`,
      body: body.trim().slice(0, 100),
      link: "communication",
    });

    return sendSuccess(res, 201, "Message sent", { message: toId(message) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getThreads, getThreadMessages, sendMessage };
