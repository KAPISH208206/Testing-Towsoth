const Content = require("../models/Content");
const Batch = require("../models/Batch");
const cloudinary = require("../utils/cloudinary");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const { withInstitution, sameInstitution, institutionFilter } = require("../utils/institutionScope");
const { pick } = require("../utils/pick");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id.toString(), ...rest };
};

// Any URL inside a content payload is rendered as a link/player for
// students, so script-capable URL schemes are rejected (plain text like
// "Note: ..." is unaffected).
const UNSAFE_SCHEME = /^[\s\u0000-\u001f]*(javascript|vbscript|data|file)\s*:/i;
const findUnsafeUrl = (value, depth = 0) => {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === "string") return UNSAFE_SCHEME.test(value) ? value : null;
  if (typeof value === "object") {
    for (const item of Object.values(value)) {
      const bad = findUnsafeUrl(item, depth + 1);
      if (bad) return bad;
    }
  }
  return null;
};

// A batch-targeted item must target one of the admin's own batches.
const checkBatch = async (batchId, req) => {
  if (!batchId) return null;
  const batch = await Batch.findById(batchId);
  if (!batch) return "The selected batch does not exist.";
  if (!sameInstitution(batch, req)) return "That batch does not belong to your institution.";
  return null;
};

// GET /api/admin/content?category=&subjectName=
const getContentList = async (req, res) => {
  try {
    const { category, subjectName } = req.query;
    const filter = { ...institutionFilter(req) };
    if (typeof category === "string" && category) filter.category = category;
    if (typeof subjectName === "string" && subjectName) filter.subjectName = subjectName;
    const items = await Content.find(filter).sort({ sortOrder: 1, createdAt: -1 });
    return sendSuccess(res, 200, "Content fetched", { content: items.map(toId) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/admin/content
// Body: { category, subjectName?, topic?, payload, batchId?, sortOrder? }
// payload is intentionally flexible (Mixed type on the model) since each
// category needs a different real shape.
const createContent = async (req, res) => {
  try {
    const { category, subjectName, topic, payload, batchId, sortOrder } = req.body;
    if (typeof category !== "string" || !category.trim() || payload === undefined || payload === null) {
      return sendError(res, 400, "category and payload are required.");
    }
    if (findUnsafeUrl(payload)) return sendError(res, 400, "Links in content must start with http:// or https://.");
    const batchError = await checkBatch(batchId, req);
    if (batchError) return sendError(res, 403, batchError);

    const content = await Content.create(withInstitution({
      category: category.trim(), subjectName: subjectName || null, topic: topic || null,
      payload, batchId: batchId || null, sortOrder: Number(sortOrder) || 0,
    }, req));

    await recordAudit({
      req,
      action: "content.created",
      resource: "Content",
      resourceId: content._id,
      details: `Created ${content.category} content${subjectName ? ` for ${subjectName}` : ""}`,
    });

    return sendSuccess(res, 201, "Content created", { content: toId(content) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PUT /api/admin/content/:id
const updateContent = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id);
    if (!content || !sameInstitution(content, req)) return sendError(res, 404, "Content not found.");

    const updates = pick(req.body, ["category", "subjectName", "topic", "payload", "batchId", "isActive", "sortOrder"]);
    if (updates.payload !== undefined && findUnsafeUrl(updates.payload)) return sendError(res, 400, "Links in content must start with http:// or https://.");
    if (updates.batchId) {
      const batchError = await checkBatch(updates.batchId, req);
      if (batchError) return sendError(res, 403, batchError);
    }
    Object.assign(content, updates);
    await content.save();

    await recordAudit({ req, action: "content.updated", resource: "Content", resourceId: content._id, details: `Updated ${content.category} content` });
    return sendSuccess(res, 200, "Content updated", { content: toId(content) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// DELETE /api/admin/content/:id
const deleteContent = async (req, res) => {
  try {
    const content = await Content.findById(req.params.id);
    // Another institution's content is reported as not found, not
    // forbidden, so ids can't be probed across tenants.
    if (!content || !sameInstitution(content, req)) return sendError(res, 404, "Content not found.");
    await Content.deleteOne({ _id: content._id });

    await recordAudit({ req, action: "content.deleted", resource: "Content", resourceId: req.params.id, details: `Deleted ${content.category} content`, status: "warning" });
    return sendSuccess(res, 200, "Content deleted");
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/admin/content/upload
// Real file upload for note/resource files (PDF, image) and video files —
// streams directly to Cloudinary, no local disk writes.
const uploadContentFile = async (req, res) => {
  try {
    if (!req.file) return sendError(res, 400, "No file uploaded.");
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      return sendError(res, 503, "File uploads aren't configured yet — ask the platform administrator to add Cloudinary credentials.");
    }

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `towsoth-edu/${req.user?.institutionId || "platform"}/content`, resource_type: "auto" },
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
    return sendServerError(res, err);
  }
};

module.exports = { getContentList, createContent, updateContent, deleteContent, uploadContentFile };
