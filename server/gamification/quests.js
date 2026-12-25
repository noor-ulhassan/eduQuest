// Quest catalog and rules. Pure functions: loading, saving and paying out
// happen in questService.js.

const quest = (id, title, description, icon, target, xp, rule, extra = {}) =>
  ({ id, title, description, icon, target, xp, rule, ...extra });

// A rule looks at one activity and says how far it moves the quest:
//   { add: n }   progress grows by n
//   { set: x }   progress becomes the size of a set that gains x
const solve = (test = () => true) => (a) => (a.type === "solve" && test(a) ? { add: 1 } : null);
const count = (type) => (a) => (a.type === type ? { add: 1 } : null);
const difficultyOf = (a) => {
  const d = String(a.difficulty || "").toLowerCase();
  return d === "expert" ? "hard" : d;
};

// One quest is drawn from each group, so every day mixes an easy start, some
// volume and something different. Pools rotate, so no quest repeats two days
// in a row.
const DAILY_GROUPS = [
  [
    quest("daily_dose", "Daily Dose", "Solve 1 problem", "Zap", 1, 25, solve()),
    quest("warm_up", "Warm-Up", "Finish any lesson, problem, quiz or match", "Play", 1, 25,
      (a) => (["solve", "chapter", "match", "quiz"].includes(a.type) ? { add: 1 } : null)),
  ],
  [
    quest("double_down", "Double Down", "Solve 2 problems", "TrendingUp", 2, 50, solve()),
    quest("xp_hunter", "XP Hunter", "Earn 75 XP", "Star", 75, 40, (a) => (a.earnedXp > 0 ? { add: a.earnedXp } : null)),
    quest("triple_threat", "Triple Threat", "Solve 3 problems", "Layers", 3, 70, solve()),
  ],
  [
    quest("hint_free_hero", "Hint-Free Hero", "Solve a problem without using hints", "Brain", 1, 40, solve((a) => !a.usedHints)),
    quest("step_up", "Step Up", "Solve a Medium or harder problem", "Mountain", 1, 50, solve((a) => difficultyOf(a) !== "easy")),
    quest("page_turner", "Page Turner", "Complete a course chapter", "BookOpen", 1, 50, count("chapter")),
    quest("quiz_time", "Quiz Time", "Finish a quiz on one of your documents", "FileQuestion", 1, 40, count("quiz")),
    quest("into_the_arena", "Into the Arena", "Finish a ranked match", "Swords", 1, 50, count("match")),
  ],
];

const WEEKLY_GROUPS = [
  [
    quest("steady_hand", "Steady Hand", "Be active on 5 different days this week", "Flame", 5, 150,
      (a) => (a.day ? { set: a.day } : null), { shields: 1 }),
  ],
  [
    quest("full_house", "Full House", "Solve problems in 3 different languages", "Globe", 3, 200,
      (a) => (a.type === "solve" ? { set: a.language } : null)),
    quest("difficulty_climber", "Difficulty Climber", "Solve an Easy, a Medium and a Hard problem", "Mountain", 3, 200,
      (a) => (a.type === "solve" ? { set: difficultyOf(a) } : null)),
    quest("ten_down", "Ten Down", "Solve 10 problems", "Code2", 10, 250, solve()),
  ],
  [
    quest("big_week", "Big Week", "Earn 500 XP", "Star", 500, 200, (a) => (a.earnedXp > 0 ? { add: a.earnedXp } : null)),
    quest("study_plan", "Study Plan", "Complete 4 course chapters", "BookOpen", 4, 200, count("chapter")),
    quest("arena_regular", "Arena Regular", "Finish 3 ranked matches", "Swords", 3, 200, count("match")),
  ],
];

const GROUPS = { daily: DAILY_GROUPS, weekly: WEEKLY_GROUPS };
const BY_ID = new Map(
  Object.entries(GROUPS).flatMap(([period, groups]) =>
    groups.flatMap((group, groupIndex) => group.map((q) => [q.id, { ...q, period, groupIndex }]))),
);

export const PERIODS = ["daily", "weekly"];
export const getQuest = (id) => BY_ID.get(id) || null;

// Finishing every quest of a period opens its chest
export const CHEST_GEMS = { daily: 20, weekly: 60 };
export const FREE_SWAPS_PER_DAY = 1;

// Small, stable string hash (FNV-1a) so players start at different offsets
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const freshQuest = (id) => ({ id, progress: 0, completed: false, claimed: false, seen: [] });

/** The quests a user gets for a period. Same inputs, same quests. */
export function drawQuests(userId, period, periodKey) {
  const dayNumber = Math.round(Date.parse(`${periodKey}T00:00:00Z`) / 86_400_000);
  const turn = period === "weekly" ? Math.floor(dayNumber / 7) : dayNumber;
  return GROUPS[period].map((group, i) =>
    freshQuest(group[(hash(`${userId}:${period}:${i}`) + turn) % group.length].id));
}

/** Another quest from the same group, or null if there is nothing to swap to. */
export function alternativeQuest(id) {
  const current = getQuest(id);
  const group = current && GROUPS[current.period][current.groupIndex];
  if (!group || group.length < 2) return null;
  const at = group.findIndex((q) => q.id === id);
  return freshQuest(group[(at + 1) % group.length].id);
}

/**
 * Apply one activity to a list of quests in place.
 * @returns {object[]} definitions of the quests this activity completed
 */
export function advanceQuests(quests, activity) {
  const completed = [];
  for (const entry of quests) {
    const def = getQuest(entry.id);
    if (!def || entry.completed) continue;
    const step = def.rule(activity);
    if (!step) continue;

    if (step.add) entry.progress += step.add;
    if (step.set) {
      if (!entry.seen.includes(step.set)) entry.seen.push(step.set);
      entry.progress = entry.seen.length;
    }
    entry.progress = Math.min(entry.progress, def.target);
    if (entry.progress >= def.target) {
      entry.completed = true;
      completed.push(def);
    }
  }
  return completed;
}
