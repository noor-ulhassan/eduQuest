import PlaygroundProgress from "../models/PlaygroundProgress.js";
import TopicPerformance from "../models/TopicPerformance.js";
import { recordActivity, playerState } from "../gamification/index.js";
import { Curriculum } from "../models/Curriculum.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { computeAndSave } from "../services/SuggestionEngine.js";
import { verifyPistonSolution } from "../services/solutionVerifier.js";

export const trackLinkedAttempt = asyncHandler(async (req, res) => {
  const { exerciseId, courseId, chapterIndex, passed } = req.body;
  const userId = req.user._id;

  if (!exerciseId || !courseId || chapterIndex == null || passed == null) {
    throw new ApiError(400, "exerciseId, courseId, chapterIndex and passed are required");
  }

  const existing = await TopicPerformance.findOne({ userId, exerciseId });

  // Already passed — ignore entirely
  if (existing?.passed) {
    return res.status(200).json(new ApiResponse(200, null, "Already passed, not tracked"));
  }

  if (!existing) {
    await TopicPerformance.create({
      userId,
      courseId,
      chapterIndex,
      exerciseId,
      attemptCount: 1,
      passed: !!passed,
      lastAttemptAt: new Date(),
    });
  } else {
    // Still working towards a pass
    await TopicPerformance.updateOne(
      { userId, exerciseId },
      {
        $inc: { attemptCount: 1 },
        $set: {
          passed: passed ? true : existing.passed,
          lastAttemptAt: new Date(),
        },
      },
    );
  }

  computeAndSave(req.user).catch(() => {});
  return res.status(200).json(new ApiResponse(200, null, "Attempt tracked"));
});

export const getProgress = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const progress = await PlaygroundProgress.find({ userId });
  return res.status(200).json(new ApiResponse(200, { progress }));
});

export const getLanguageProgress = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { language } = req.params;
  const progress = await PlaygroundProgress.findOne({ userId, language });
  return res.status(200).json(new ApiResponse(200, { progress }));
});

export const enrollPlayground = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { language } = req.body;

  if (!language?.trim()) throw new ApiError(400, "Language is required");

  const curriculumExists = await Curriculum.exists({ language });
  if (!curriculumExists) throw new ApiError(400, "Invalid language");

  let progress = await PlaygroundProgress.findOne({ userId, language });

  if (progress) {
    return res.status(200).json(
      new ApiResponse(200, { progress }, "Already enrolled"),
    );
  }

  progress = await PlaygroundProgress.create({
    userId,
    language,
    completedProblems: [],
    totalXpEarned: 0,
  });

  return res.status(201).json(
    new ApiResponse(201, { progress }, "Enrolled successfully"),
  );
});

const alreadyCompletedResponse = (res, user) =>
  res.status(200).json(
    new ApiResponse(200, {
      message: "Problem already completed",
      alreadyCompleted: true,
      user: playerState(user),
    }),
  );

// Same fallback the client uses (usePlaygroundData) when executionMode is unset.
const getExecutionMode = (curriculum) =>
  curriculum.executionMode ||
  (["html", "css"].includes(curriculum.language?.toLowerCase())
    ? "livepreview"
    : curriculum.language?.toLowerCase() === "react"
      ? "react"
      : "piston");

const MAX_SUBMITTED_CODE = 50_000;

export const completeProblem = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { language, problemId, code } = req.body;

  if (!language || !problemId) {
    throw new ApiError(400, "Missing required fields");
  }

  const curriculum = await Curriculum.findOne({ language });
  if (!curriculum) {
    throw new ApiError(400, "Unknown language curriculum");
  }

  let problem = null;
  for (const chapter of curriculum.chapters) {
    problem = chapter.problems.find((p) => p.id === problemId) || null;
    if (problem) break;
  }

  if (!problem) {
    throw new ApiError(400, "Unknown problem ID");
  }
  const baseXP = problem.xp;
  const difficulty = problem.difficulty || "easy";

  // Already solved: answer early, before spending a code-runner call.
  const alreadyDone = await PlaygroundProgress.exists({
    userId,
    language,
    completedProblems: problemId,
  });
  if (alreadyDone) return alreadyCompletedResponse(res, req.user);

  // Code problems (JavaScript, Python, C++...) are re-checked on the server.
  // Live-preview (HTML/CSS) and React tests need a real browser, so those
  // are still checked in the student's browser only.
  if (getExecutionMode(curriculum) === "piston" && problem.type !== "interactive") {
    if (!problem.testFunction) {
      throw new ApiError(400, "This problem has no tests to check");
    }
    if (typeof code !== "string" || !code.trim()) {
      throw new ApiError(400, "Submit your code to save progress");
    }
    if (code.length > MAX_SUBMITTED_CODE) {
      throw new ApiError(413, "Code is too long");
    }

    let verdict;
    try {
      verdict = await verifyPistonSolution({
        language: curriculum.pistonLanguage || language,
        code,
        testFunction: problem.testFunction,
      });
    } catch (err) {
      console.error("[Playground] Solution check failed:", err.message);
      throw new ApiError(
        503,
        "The code runner is unavailable, so progress wasn't saved. Please try again.",
      );
    }
    if (!verdict.supported) {
      throw new ApiError(400, "This language can't be checked by the code runner");
    }
    if (!verdict.passed) {
      throw new ApiError(422, "Your solution didn't pass the tests on the server");
    }
  }

  const usedHints = req.body.usedHints === true;
  const solveTimeMs =
    typeof req.body.solveTimeMs === "number" && req.body.solveTimeMs > 0
      ? req.body.solveTimeMs
      : null;

  const updatedProgress = await PlaygroundProgress.findOneAndUpdate(
    { userId, language, completedProblems: { $ne: problemId } },
    { $addToSet: { completedProblems: problemId } },
    { new: true },
  );

  if (!updatedProgress) {
    const existing = await PlaygroundProgress.findOne({ userId, language });
    if (existing?.completedProblems.includes(problemId)) {
      return alreadyCompletedResponse(res, req.user);
    }
    try {
      await PlaygroundProgress.create({ userId, language, completedProblems: [problemId] });
    } catch (createErr) {
      if (createErr.code !== 11000) throw createErr;
      return alreadyCompletedResponse(res, req.user);
    }
  }

  const progress =
    updatedProgress || (await PlaygroundProgress.findOne({ userId, language }));
  const solved = new Set(progress.completedProblems);
  const isFinished = (chapter) => chapter.problems.every((p) => solved.has(p.id));
  const chapter = curriculum.chapters.find((ch) => ch.problems.some((p) => p.id === problemId));

  const { user, rewards } = await recordActivity(
    userId,
    {
      type: "solve",
      baseXP,
      language,
      difficulty,
      usedHints,
      solveTimeMs,
      chapterCompleted: isFinished(chapter),
      languageCompleted: curriculum.chapters.every(isFinished),
    },
    { key: `solve:${language}:${problemId}` },
  ).catch(async (err) => {
    // Not paid, so don't leave it marked as solved: the student can retry.
    await PlaygroundProgress.updateOne({ _id: progress._id }, { $pull: { completedProblems: problemId } });
    throw err;
  });
  if (!rewards) return alreadyCompletedResponse(res, user);

  await PlaygroundProgress.updateOne(
    { _id: progress._id },
    { $inc: { totalXpEarned: rewards.lines[0].xp } },
  );
  computeAndSave(req.user).catch(() => {});

  return res.status(200).json(
    new ApiResponse(200, { rewards, user: playerState(user), progress }),
  );
});
