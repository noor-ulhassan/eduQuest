import { BADGE_REWARDS } from "./economy.js";

// The one achievement catalog, used by the server to award badges and by the
// client to display them. Each track follows a single number; every tier is a
// badge with its own title and rarity. Thresholds are reachable with the
// content that exists (229 playground problems, six languages).
const tier = (threshold, title, rarity) => ({ threshold, title, rarity });

export const TRACKS = [
  {
    key: "solver", name: "Problem Crusher", category: "Practice", icon: "Code2", stat: "problemsSolved",
    description: "Solve playground problems in any language",
    tiers: [tier(1, "First Blood", "Common"), tier(10, "Coder", "Common"), tier(50, "Problem Solver", "Rare"), tier(100, "Centurion", "Epic"), tier(200, "Elite", "Legendary")],
  },
  {
    key: "hard_hitter", name: "Hard Hitter", category: "Practice", icon: "Mountain", stat: "hardSolved",
    description: "Solve Hard or Expert problems",
    tiers: [tier(1, "Brave", "Common"), tier(10, "Summit Seeker", "Rare"), tier(30, "Peak Performer", "Epic")],
  },
  {
    key: "independent", name: "Self-Reliant", category: "Practice", icon: "Brain", stat: "hintFreeSolved",
    description: "Solve problems without opening a hint",
    tiers: [tier(5, "Self-Starter", "Common"), tier(25, "Sharp Mind", "Rare"), tier(100, "Unaided", "Epic")],
  },
  {
    key: "speedster", name: "Speedster", category: "Practice", icon: "Zap", stat: "fastSolved",
    description: "Solve a Hard problem within 10 minutes",
    tiers: [tier(1, "Speed Demon", "Rare"), tier(10, "Lightning", "Epic")],
  },
  {
    key: "polyglot", name: "Polyglot", category: "Practice", icon: "Globe", stat: "languagesMastered",
    description: "Finish every problem in a language",
    tiers: [tier(1, "Specialist", "Rare"), tier(2, "Bilingual", "Epic"), tier(4, "Polyglot", "Legendary")],
  },
  {
    key: "chapters", name: "Chapter Master", category: "Learn", icon: "BookOpen", stat: "chaptersCompleted",
    description: "Complete course or playground chapters",
    tiers: [tier(1, "Chapter Clear", "Common"), tier(5, "Bookworm", "Common"), tier(25, "Dedicated", "Rare"), tier(50, "Book Master", "Epic")],
  },
  {
    key: "courses", name: "Scholar", category: "Learn", icon: "GraduationCap", stat: "coursesCompleted",
    description: "Finish whole courses",
    tiers: [tier(1, "Apprentice", "Common"), tier(3, "Scholar", "Rare"), tier(10, "Academic", "Epic")],
  },
  {
    key: "quizzes", name: "Quiz Whiz", category: "Learn", icon: "FileQuestion", stat: "quizzesTaken",
    description: "Finish quizzes on your documents",
    tiers: [tier(1, "Quiz Taker", "Common"), tier(10, "Quiz Whiz", "Rare"), tier(50, "Examiner", "Epic")],
  },
  {
    key: "competitor", name: "Competitor", category: "Compete", icon: "Trophy", stat: "matchesWon",
    description: "Win ranked matches",
    tiers: [tier(1, "First Victory", "Rare"), tier(10, "Gladiator", "Epic"), tier(50, "Champion", "Legendary")],
  },
  {
    key: "challenger", name: "Always Ready", category: "Compete", icon: "Swords", stat: "matchesPlayed",
    description: "Finish ranked matches, win or lose",
    tiers: [tier(1, "First Match", "Common"), tier(10, "Regular", "Common"), tier(50, "Battle-Tested", "Rare")],
  },
  {
    key: "climber", name: "Division Climber", category: "Compete", icon: "TrendingUp", stat: "bestDivision",
    description: "Get promoted in the weekly divisions",
    tiers: [tier(1, "Promoted", "Common"), tier(2, "On the Rise", "Rare"), tier(4, "Top Division", "Legendary")],
  },
  {
    key: "streak", name: "Streak Warrior", category: "Consistency", icon: "Flame", stat: "longestStreak",
    description: "Learn something every day",
    tiers: [tier(3, "On Fire", "Common"), tier(7, "Unstoppable", "Rare"), tier(30, "Eternal Flame", "Epic"), tier(100, "Eternal", "Legendary")],
  },
  {
    key: "goals", name: "Goal Getter", category: "Consistency", icon: "Target", stat: "goalsReached",
    description: "Reach your daily XP goal",
    tiers: [tier(1, "Goal Getter", "Common"), tier(20, "Disciplined", "Rare"), tier(75, "Relentless", "Epic")],
  },
  {
    key: "quests", name: "Quest Explorer", category: "Consistency", icon: "Compass", stat: "questsCompleted",
    description: "Complete daily and weekly quests",
    tiers: [tier(1, "Adventurer", "Common"), tier(25, "Quest Explorer", "Rare"), tier(100, "Quest Master", "Epic")],
  },
  {
    key: "level", name: "Legend", category: "Consistency", icon: "Award", stat: "level",
    description: "Reach higher levels",
    tiers: [tier(10, "Rising Star", "Rare"), tier(50, "Veteran", "Epic"), tier(100, "Grandmaster", "Legendary")],
  },
  // Secret achievements stay hidden until they're earned
  {
    key: "night_owl", name: "Night Owl", category: "Secret", icon: "Moon", stat: "nightSolves", secret: true,
    description: "Solved a problem between midnight and 4 am",
    tiers: [tier(1, "Night Owl", "Rare")],
  },
  {
    key: "comeback", name: "Comeback", category: "Secret", icon: "RotateCcw", stat: "comebacks", secret: true,
    description: "Came back after a week or more away",
    tiers: [tier(1, "Comeback Kid", "Common")],
  },
  {
    key: "flawless", name: "Flawless", category: "Secret", icon: "Sparkles", stat: "perfectMatches", secret: true,
    description: "Answered every question correctly in a ranked match",
    tiers: [tier(1, "Flawless", "Epic")],
  },
];

const LANGUAGE_NAMES = {
  javascript: "JavaScript", typescript: "TypeScript", html: "HTML", css: "CSS",
  php: "PHP", csharp: "C#", "c++": "C++", cpp: "C++",
};
const languageName = (language) =>
  LANGUAGE_NAMES[language.toLowerCase()] || language.charAt(0).toUpperCase() + language.slice(1);

/** Badge for finishing every problem in one language. */
export const languageBadge = (language) => ({
  key: `language:${language.toLowerCase()}`,
  title: `${languageName(language)} Master`,
  icon: "Code2",
  rarity: "Legendary",
});

/** Current value of the number a track follows. */
export function statValue(user, stat) {
  if (stat === "longestStreak") return Math.max(user.longestStreak || 0, user.dayStreak || 0);
  if (stat === "level") return user.level || 1;
  if (stat === "questsCompleted") return user.questsCompleted || 0;
  return user.stats?.[stat] || 0;
}

// Older badges have no key, so titles are compared too.
const hasBadge = (user, badge) =>
  (user.badges || []).some((b) => b.key === badge.key || b.title === badge.title);

const badgesFor = (track) =>
  track.tiers.map((t, i) => ({
    key: `${track.key}:${i + 1}`, title: t.title, icon: track.icon, rarity: t.rarity, threshold: t.threshold,
  }));

/** Badges the user qualifies for but doesn't have yet. */
export function findNewBadges(user) {
  return TRACKS.flatMap((track) => {
    const value = statValue(user, track.stat);
    return badgesFor(track).filter((b) => value >= b.threshold && !hasBadge(user, b));
  });
}

/** Add a badge to the user. @returns {boolean} false if they already had it */
export function grantBadge(user, badge, earnedAt = new Date()) {
  if (hasBadge(user, badge)) return false;
  user.badges.push({ key: badge.key, title: badge.title, icon: badge.icon, rarity: badge.rarity, earnedAt });
  return true;
}

/** Catalog plus this user's progress, for display. */
export function describeAchievements(user) {
  return TRACKS.map((track) => {
    const value = statValue(user, track.stat);
    const tiers = badgesFor(track).map((b) => {
      const owned = (user.badges || []).find((x) => x.key === b.key || x.title === b.title);
      return {
        title: b.title, rarity: b.rarity, threshold: b.threshold,
        reward: BADGE_REWARDS[b.rarity], earned: Boolean(owned), earnedAt: owned?.earnedAt || null,
      };
    });
    const tierReached = tiers.filter((t) => t.earned).length;
    if (track.secret && tierReached === 0) {
      return { key: track.key, name: "Secret", category: track.category, icon: "Lock", secret: true, description: "Keep exploring to find this one", value: 0, tierReached: 0, tiers: [] };
    }
    return { key: track.key, name: track.name, category: track.category, icon: track.icon, secret: Boolean(track.secret), description: track.description, value, tierReached, tiers };
  });
}

const TITLE_RARITIES = new Set(["Epic", "Legendary"]);
/** Badge titles the user may show next to their name. */
export const availableTitles = (user) =>
  (user.badges || []).filter((b) => TITLE_RARITIES.has(b.rarity)).map((b) => b.title);
