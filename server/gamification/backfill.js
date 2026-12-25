import { ActivityDay } from "../models/ActivityDay.js";
import { Course } from "../models/AiCourse.js";
import { CompetitionResult } from "../models/CompetitionResult.model.js";
import { Curriculum } from "../models/Curriculum.js";
import Enrollment from "../models/EnrollmentModel.js";
import PlaygroundProgress from "../models/PlaygroundProgress.js";
import QuizAttempt from "../models/QuizAttempt.js";
import { findNewBadges, grantBadge, languageBadge } from "./achievements.js";
import { addDays, dayKey } from "./calendar.js";

const CALENDAR_DAYS_TO_FILL = 60;

async function playgroundHistory(userId) {
  const progress = await PlaygroundProgress.find({ userId }).select("language completedProblems").lean();
  const curriculums = await Curriculum.find({ language: { $in: progress.map((p) => p.language) } })
    .select("language chapters.problems.id chapters.problems.difficulty").lean();

  const totals = { solved: 0, hard: 0, chapters: 0, languages: [] };
  for (const { language, completedProblems = [] } of progress) {
    const done = new Set(completedProblems);
    totals.solved += done.size;
    const chapters = curriculums.find((c) => c.language === language)?.chapters || [];
    const finished = chapters.filter((ch) => ch.problems.length && ch.problems.every((p) => done.has(p.id)));
    totals.chapters += finished.length;
    if (chapters.length && finished.length === chapters.length) totals.languages.push(language);
    for (const p of chapters.flatMap((ch) => ch.problems)) {
      if (done.has(p.id) && ["Hard", "Expert"].includes(p.difficulty)) totals.hard += 1;
    }
  }
  return totals;
}

async function courseHistory(userEmail) {
  const enrollments = await Enrollment.find({ userEmail }).select("courseId completedChapters").lean();
  const courses = await Course.find({ courseId: { $in: enrollments.map((e) => e.courseId) } })
    .select("courseId noOfChapters").lean();
  let chapters = 0;
  let finished = 0;
  for (const { courseId, completedChapters = [] } of enrollments) {
    chapters += completedChapters.length;
    const total = courses.find((c) => c.courseId === courseId)?.noOfChapters;
    if (total && completedChapters.length >= total) finished += 1;
  }
  return { chapters, finished };
}

/**
 * Fill an account's lifetime counters from its real history, once. Badges it
 * already deserves are added without XP or gems, so nobody's rank jumps the
 * first time they open the new version. Changes `user` in place.
 */
export async function backfillStats(user) {
  if (user.statsReadyAt) return;
  const userId = user._id;
  const [playground, courses, matchesPlayed, matchesWon, quizzesTaken] = await Promise.all([
    playgroundHistory(userId),
    courseHistory(user.email),
    CompetitionResult.countDocuments({ userId, status: "completed" }),
    CompetitionResult.countDocuments({ userId, status: "completed", rank: 1 }),
    QuizAttempt.countDocuments({ userId }),
  ]);
  const before = (key) => user.achievementProgress?.get?.(key) || 0; // counters from v1

  user.stats.problemsSolved = Math.max(playground.solved, before("solve_master"));
  user.stats.hardSolved = playground.hard;
  user.stats.languagesMastered = playground.languages.length;
  user.stats.chaptersCompleted = Math.max(playground.chapters + courses.chapters, before("chapters_completed"));
  user.stats.coursesCompleted = Math.max(courses.finished, before("learner"));
  user.stats.matchesPlayed = matchesPlayed;
  user.stats.matchesWon = Math.max(matchesWon, before("competitor"));
  user.stats.quizzesTaken = quizzesTaken;
  if (user.badges.some((b) => b.title === "Speed Demon")) user.stats.fastSolved = 1;

  if (!user.lastActiveDay && user.lastSolvedDate) {
    user.lastActiveDay = dayKey(user.lastSolvedDate, user.timezone);
  }
  user.longestStreak = Math.max(user.longestStreak || 0, user.dayStreak || 0);

  playground.languages.forEach((language) => grantBadge(user, languageBadge(language)));
  findNewBadges(user).forEach((badge) => grantBadge(user, badge));

  // The days of the current streak were active days; show them as such.
  const days = Math.min(user.lastActiveDay ? user.dayStreak || 0 : 0, CALENDAR_DAYS_TO_FILL);
  if (days > 0) {
    await ActivityDay.bulkWrite(
      Array.from({ length: days }, (_, i) => ({
        updateOne: {
          filter: { userId, day: addDays(user.lastActiveDay, -i) },
          update: { $setOnInsert: { actions: 1 } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }
  user.statsReadyAt = new Date();
}
