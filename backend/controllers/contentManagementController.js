const Content = require("../models/Content");
const cloudinary = require("../utils/cloudinary");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id.toString(), ...rest };
};

// GET /api/admin/content?category=&subjectName=
const getContentList = async (req, res) => {
  try {
    const { category, subjectName } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (subjectName) filter.subjectName = subjectName;
    const items = await Content.find(filter).sort({ sortOrder: 1, createdAt: -1 });
    return sendSuccess(res, 200, "Content fetched", { content: items.map(toId) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/content
// Body: { category, subjectName?, topic?, payload, batchId?, sortOrder? }
// payload is intentionally flexible (Mixed type on the model) since each
// category needs a different real shape — the admin UI builds the right
// payload per category; this endpoint just persists it for real.
const createContent = async (req, res) => {
  try {
    const { category, subjectName, topic, payload, batchId, sortOrder } = req.body;
    if (!category || payload === undefined) {
      return sendError(res, 400, "category and payload are required.");
    }

    const content = await Content.create({
      category, subjectName: subjectName || null, topic: topic || null,
      payload, batchId: batchId || null, sortOrder: sortOrder || 0,
    });

    await recordAudit({
      req,
      action: "content.created",
      resource: "Content",
      resourceId: content._id,
      details: `Created ${category} content${subjectName ? ` for ${subjectName}` : ""}`,
    });

    return sendSuccess(res, 201, "Content created", { content: toId(content) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PUT /api/admin/content/:id
const updateContent = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content) return sendError(res, 404, "Content not found.");

    const { _id, __v, ...safeUpdates } = req.body;
    Object.assign(content, safeUpdates);
    await content.save();

    await recordAudit({ req, action: "content.updated", resource: "Content", resourceId: content._id, details: `Updated ${content.category} content` });
    return sendSuccess(res, 200, "Content updated", { content: toId(content) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/admin/content/:id
const deleteContent = async (req, res) => {
  try {
    const content = await Content.findByIdAndDelete(req.params.id);
    if (!content) return sendError(res, 404, "Content not found.");

    await recordAudit({ req, action: "content.deleted", resource: "Content", resourceId: req.params.id, details: `Deleted ${content.category} content`, status: "warning" });
    return sendSuccess(res, 200, "Content deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/content/upload
// Real file upload for note/resource files (PDF, image) and video files —
// streams directly to Cloudinary, no local disk writes.
const uploadContentFile = async (req, res) => {
  try {
    if (!req.file) return sendError(res, 400, "No file uploaded.");

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "towsoth-edu/content", resource_type: "auto" },
        (err, result) => (err ? reject(err) : resolve(result))
      );
      stream.end(req.file.buffer);
    });

    return sendSuccess(res, 200, "File uploaded", {
      url: uploadResult.secure_url,
      resourceType: uploadResult.resource_type,
      bytes: uploadResult.bytes,
    });
  } catch (err) {
    return sendError(res, 500, err.message || "Upload failed.");
  }
};

module.exports = { getContentList, createContent, updateContent, deleteContent, uploadContentFile };
