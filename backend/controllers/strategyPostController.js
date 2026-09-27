const StrategyPost = require("../models/StrategyPost");
const Subject = require("../models/Subject");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { institutionFilter, withInstitution } = require("../utils/institutionScope");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  return obj;
};

// ~200 words/minute, rounded up to a whole minute, minimum 1 — a
// genuinely computed read time instead of an authored guess.
// subjectName is user-written text — never use it as a raw pattern.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const computeReadTime = (body) => {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min`;
};

// GET /api/student/strategy-posts
// Real replacement for CommunityPage.tsx's hardcoded strategyPosts array.
// "verified" is computed live, not stored: true only if the author has a
// real Subject matching the post's declared subject with an improving
// (trend: "rising") real trend right now. This isn't authority
// verification of the exact improvement claimed — it's an honest,
// real signal that the post's subject-matter aligns with the author's
// actual current performance data, which is what's actually checkable.
const getStrategyPosts = async (req, res) => {
  try {
    const posts = await StrategyPost.find(institutionFilter(req)).sort({ createdAt: -1 }).limit(50);
    if (posts.length === 0) return sendSuccess(res, 200, "Strategy posts fetched", { posts: [] });

    const authorIds = [...new Set(posts.map((p) => p.authorId.toString()))];
    const authorSubjects = await Subject.find({ studentId: { $in: authorIds } }).select("studentId name trend");

    const shaped = posts.map((p) => {
      const obj = toId(p);
      obj.author = "Anonymous Student"; // authorId intentionally not exposed here
      obj.isMine = p.authorId.toString() === req.user._id.toString();
      obj.readTime = computeReadTime(p.body);
      obj.verified = p.subjectName
        ? authorSubjects.some(
            (s) =>
              s.studentId.toString() === p.authorId.toString() &&
              s.name.toLowerCase().includes(p.subjectName.toLowerCase()) &&
              s.trend === "rising"
          )
        : false;
      delete obj.authorId;
      delete obj.body; // list view doesn't need the full write-up
      return obj;
    });

    return sendSuccess(res, 200, "Strategy posts fetched", { posts: shaped });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/student/strategy-posts
// Body: { title, body, improvement, topics, subjectName }
const createStrategyPost = async (req, res) => {
  try {
    const { title, body, improvement, topics, subjectName } = req.body;
    if (!title?.trim() || !body?.trim() || !improvement?.trim()) {
      return sendError(res, 400, "title, body, and improvement are all required.");
    }

    const post = await StrategyPost.create(
      withInstitution(
        {
          authorId: req.user._id,
          title: title.trim(),
          body: body.trim(),
          improvement: improvement.trim(),
          topics: Array.isArray(topics) ? topics.filter(Boolean) : [],
          subjectName: subjectName?.trim() || null,
        },
        req
      )
    );

    return sendSuccess(res, 201, "Strategy post created", { post: toId(post) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/student/strategy-posts/:id
// Real detail view for "Read Strategy" — includes the full body, which
// the list endpoint deliberately omits.
const getStrategyPostDetail = async (req, res) => {
  try {
    const post = await StrategyPost.findById(req.params.id);
    if (!post) return sendError(res, 404, "Post not found.");
    if (post.institutionId !== (req.user.institutionId ?? null)) {
      return sendError(res, 403, "Not authorized to view this post.");
    }

    const authorSubjects = post.subjectName
      ? await Subject.find({ studentId: post.authorId, name: { $regex: escapeRegex(post.subjectName), $options: "i" } })
      : [];
    const verified = authorSubjects.some((s) => s.trend === "rising");

    const obj = toId(post);
    obj.author = "Anonymous Student";
    obj.isMine = post.authorId.toString() === req.user._id.toString();
    obj.readTime = computeReadTime(post.body);
    obj.verified = verified;
    delete obj.authorId;

    return sendSuccess(res, 200, "Strategy post fetched", { post: obj });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// DELETE /api/student/strategy-posts/:id — author only
const deleteStrategyPost = async (req, res) => {
  try {
    const post = await StrategyPost.findById(req.params.id);
    if (!post) return sendError(res, 404, "Post not found.");
    if (post.authorId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, "You can only delete your own posts.");
    }

    await StrategyPost.findByIdAndDelete(req.params.id);
    return sendSuccess(res, 200, "Post deleted");
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getStrategyPosts, createStrategyPost, getStrategyPostDetail, deleteStrategyPost };
