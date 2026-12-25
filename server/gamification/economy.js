// Every number that balances the game lives here, so tuning never means
// hunting through controllers.
import { calculateRank, getLevelFromXP } from "../utils/progression.js";

export const rankFor = calculateRank;
export const levelFor = getLevelFromXP;

// ── Paid out for each badge, by rarity ──────────────────────────────────────
export const BADGE_REWARDS = {
  Common: { xp: 25, gems: 10 },
  Rare: { xp: 75, gems: 25 },
  Epic: { xp: 200, gems: 60 },
  Legendary: { xp: 500, gems: 150 },
};

export const GEMS_PER_LEVEL = 20;

// ── Daily goal ──────────────────────────────────────────────────────────────
export const DAILY_GOALS = [
  { xp: 20, name: "Casual" },
  { xp: 50, name: "Regular" },
  { xp: 100, name: "Serious" },
  { xp: 200, name: "Intense" },
];
export const DAILY_GOAL_GEMS = 10;

// ── Shop ────────────────────────────────────────────────────────────────────
export const SHOP = {
  streak_shield: {
    id: "streak_shield", name: "Streak Shield", price: 100,
    description: "Covers one missed day automatically. You can hold two.",
  },
  streak_repair: {
    id: "streak_repair", name: "Streak Repair", price: 150,
    description: "Bring back a streak you lost in the last two days.",
  },
};
// One daily quest swap is free each day; further swaps cost gems
export const QUEST_SWAP_PRICE = 30;

// ── XP for each activity ────────────────────────────────────────────────────
const FAST_SOLVE_MS = 10 * 60 * 1000;
export const QUIZ_REWARDS_PER_DAY = 3;

const isHard = (difficulty) => ["hard", "expert"].includes(String(difficulty || "").toLowerCase());

export const isFastSolve = ({ difficulty, solveTimeMs }) =>
  isHard(difficulty) && solveTimeMs != null && solveTimeMs > 0 && solveTimeMs <= FAST_SOLVE_MS;

/**
 * XP lines for an activity. Lines are itemised so the player can see why they
 * got what they got.
 * @returns {{ source: string, label: string, xp: number }[]}
 */
export function xpLinesFor(activity) {
  switch (activity.type) {
    case "solve": {
      const factor = (activity.usedHints ? 0.9 : 1) * (isFastSolve(activity) ? 1.25 : 1);
      const lines = [
        { source: "solve", label: isFastSolve(activity) ? "Fast solve" : "Problem solved", xp: Math.max(1, Math.round((activity.baseXP || 0) * factor)) },
      ];
      if (activity.chapterCompleted) lines.push({ source: "chapter", label: "Playground chapter complete", xp: 100 });
      if (activity.languageCompleted) lines.push({ source: "language", label: "Language mastered", xp: 500 });
      return lines;
    }
    case "chapter":
      return activity.courseCompleted
        ? [{ source: "course", label: "Course complete", xp: 300 }]
        : [{ source: "chapter", label: "Chapter complete", xp: 150 }];
    case "match": {
      if (!activity.score || activity.score <= 0) return [{ source: "match", label: "Match played", xp: 10 }];
      const base = activity.placement === 0 ? 100 : activity.placement === 1 ? 50 : 25;
      const sizeFactor = Math.max(1, Math.log2(Math.max(activity.totalPlayers || 2, 2)));
      return [{
        source: "match",
        label: activity.placement === 0 ? "Match won" : "Match finished",
        xp: Math.round((base + Math.floor(activity.score / 10)) * sizeFactor),
      }];
    }
    case "quiz":
      return [{ source: "quiz", label: "Quiz finished", xp: 10 + Math.round((activity.percentage || 0) / 10) }];
    case "quest":
      return activity.xp > 0 ? [{ source: "quest", label: activity.label || "Quest reward", xp: activity.xp }] : [];
    case "grant":
      return [{ source: "grant", label: activity.label || "Bonus XP", xp: activity.xp || 0 }];
    default:
      return [];
  }
}

// Learning activity keeps a streak alive; collecting a reward doesn't.
const STREAK_ACTIVITIES = new Set(["solve", "chapter", "match", "quiz"]);
export const countsForStreak = (activity) => STREAK_ACTIVITIES.has(activity.type);

/** How an activity moves the lifetime counters behind achievements. */
export function statChangesFor(activity, { hour } = {}) {
  switch (activity.type) {
    case "solve":
      return {
        problemsSolved: 1,
        hardSolved: isHard(activity.difficulty) ? 1 : 0,
        hintFreeSolved: activity.usedHints ? 0 : 1,
        fastSolved: isFastSolve(activity) ? 1 : 0,
        chaptersCompleted: activity.chapterCompleted ? 1 : 0,
        languagesMastered: activity.languageCompleted ? 1 : 0,
        nightSolves: hour != null && hour < 4 ? 1 : 0,
      };
    case "chapter":
      return { chaptersCompleted: 1, coursesCompleted: activity.courseCompleted ? 1 : 0 };
    case "match":
      return {
        matchesPlayed: 1,
        matchesWon: activity.placement === 0 && activity.score > 0 ? 1 : 0,
        perfectMatches: activity.perfect ? 1 : 0,
      };
    case "quiz":
      return { quizzesTaken: 1 };
    default:
      return {};
  }
}
