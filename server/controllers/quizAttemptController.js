import QuizAttempt from "../models/QuizAttempt.js";
import Document from "../models/Document.js";
import { playerState, recordQuiz } from "../gamification/index.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

export const saveQuizAttempt = asyncHandler(async (req, res) => {
  const { documentId, qaPairs } = req.body;

  if (!documentId || !Array.isArray(qaPairs) || qaPairs.length === 0) {
    throw new ApiError(400, "Missing required fields");
  }

  // Count the answers here instead of trusting a score sent alongside them
  const totalQuestions = qaPairs.length;
  const score = qaPairs.filter((qa) => qa?.userAnswer && qa.userAnswer === qa.correctAnswer).length;

  const document = await Document.findOne({ _id: documentId, userId: req.user._id });
  if (!document) throw new ApiError(404, "Document not found");

  const percentage = Math.round((score / totalQuestions) * 100);

  const attempt = await QuizAttempt.create({
    userId: req.user._id,
    documentId,
    score,
    totalQuestions,
    percentage,
    qaPairs,
    cloudinaryUrl: document.filePath || "",
  });

  // The attempt is saved either way; a reward problem shouldn't lose it.
  const { user, rewards } = await recordQuiz(req.user, { documentId, percentage }).catch((err) => {
    console.error("[Quiz] Reward failed:", err);
    return { user: req.user, rewards: null };
  });

  return res.status(201).json(
    new ApiResponse(201, { data: attempt, rewards, user: playerState(user) }, "Quiz attempt saved successfully"),
  );
});

export const getAttemptsByDocument = asyncHandler(async (req, res) => {
  const { documentId } = req.params;

  const attempts = await QuizAttempt.find({
    documentId,
    userId: req.user._id,
  }).sort({ createdAt: -1 });

  return res.status(200).json(
    new ApiResponse(200, { count: attempts.length, data: attempts }),
  );
});
