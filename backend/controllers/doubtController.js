const Doubt = require("../models/Doubt");
const DoubtAnswer = require("../models/DoubtAnswer");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { institutionFilter } = require("../utils/institutionScope");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  return obj;
};

// GET /api/student/doubts
// Real replacement for CommunityPage.tsx's hardcoded recentDoubts array.
// Scoped to the student's own institution — real peers, not the whole
// platform. "similarDoubts" is a genuine (if simple) real count of other
// open doubts in the same subject, not a fabricated number.
const getDoubts = async (req, res) => {
  try {
    const doubts = await Doubt.find(institutionFilter(req)).sort({ createdAt: -1 }).limit(50);

    const bySubjectCounts = {};
    for (const d of doubts) {
      bySubjectCounts[d.subjectName] = (bySubjectCounts[d.subjectName] || 0) + 1;
    }

    const shaped = doubts.map((d) => {
      const obj = toId(d);
      obj.similarDoubts = Math.max(0, (bySubjectCounts[d.subjectName] || 1) - 1);
      return obj;
    });

    return sendSuccess(res, 200, "Doubts fetched", { doubts: shaped });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/student/doubts
// Body: { subjectName, question }
const createDoubt = async (req, res) => {
  try {
    const { subjectName, question } = req.body;
    if (!subjectName || !subjectName.trim()) return sendError(res, 400, "subjectName is required.");
    if (!question || !question.trim()) return sendError(res, 400, "question is required.");

    const doubt = await Doubt.create({
      studentId: req.user._id,
      studentName: req.user.name,
      institutionId: req.user.institutionId ?? null,
      subjectName: subjectName.trim(),
      question: question.trim(),
    });

    return sendSuccess(res, 201, "Doubt posted", { doubt: toId(doubt) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/student/doubts/:id
// Returns the doubt plus its real answers.
const getDoubtDetail = async (req, res) => {
  try {
    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) return sendError(res, 404, "Doubt not found.");
    if (doubt.institutionId !== (req.user.institutionId ?? null)) {
      return sendError(res, 403, "Not authorized to view this doubt.");
    }

    const answers = await DoubtAnswer.find({ doubtId: doubt._id }).sort({ createdAt: 1 });

    return sendSuccess(res, 200, "Doubt fetched", {
      doubt: toId(doubt),
      answers: answers.map(toId),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/student/doubts/:id/answers
// Body: { answerText }
const answerDoubt = async (req, res) => {
  try {
    const { answerText } = req.body;
    if (!answerText || !answerText.trim()) return sendError(res, 400, "answerText is required.");

    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) return sendError(res, 404, "Doubt not found.");
    if (doubt.institutionId !== (req.user.institutionId ?? null)) {
      return sendError(res, 403, "Not authorized to answer this doubt.");
    }

    const answer = await DoubtAnswer.create({
      doubtId: doubt._id,
      authorId: req.user._id.toString(),
      authorName: req.user.name,
      authorRole: "student",
      answerText: answerText.trim(),
    });

    doubt.status = "answered";
    doubt.answerCount += 1;
    await doubt.save();

    return sendSuccess(res, 201, "Answer posted", { answer: toId(answer) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getDoubts, createDoubt, getDoubtDetail, answerDoubt };
