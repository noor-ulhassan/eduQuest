import { ActivityDay } from "../models/ActivityDay.js";
import { LedgerEntry } from "../models/LedgerEntry.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { findNewBadges, grantBadge, languageBadge } from "./achievements.js";
import { backfillStats } from "./backfill.js";
import { dayKey, localHour } from "./calendar.js";
import { addWeeklyXp } from "./divisions.js";
import {
  BADGE_REWARDS, DAILY_GOAL_GEMS, GEMS_PER_LEVEL, countsForStreak, levelFor, rankFor, statChangesFor, xpLinesFor,
} from "./economy.js";
import { MAX_SHIELDS, extendStreak, settleStreak } from "./streak.js";

const MAX_ATTEMPTS = 5;
const COMEBACK_DAYS = 7;

/**
 * Load a user, change them, save them. If another reward saved first, the
 * change is redone on fresh data instead of overwriting it.
 */
export async function changeUser(userId, change) {
  for (let attempt = 1; ; attempt++) {
    const user = await User.findById(userId).select("-password");
    if (!user) throw new ApiError(404, "User not found");
    await backfillStats(user);
    const result = await change(user);
    try {
      await user.save();
      return { user, result };
    } catch (err) {
      if (err.name !== "VersionError" || attempt >= MAX_ATTEMPTS) throw err;
    }
  }
}

/** The player's numbers, as the client keeps them. */
export const playerState = (user) => ({
  xp: user.xp,
  level: user.level,
  league: user.league,
  gems: user.gems,
  badges: user.badges,
  activeTitle: user.activeTitle,
  dayStreak: user.dayStreak,
  longestStreak: user.longestStreak,
  streakShields: user.streakShields,
  questsCompleted: user.questsCompleted,
  dailyGoal: user.dailyGoal,
  today: user.today,
});

/** Mark days a shield or repair covered, for the calendar. */
export async function markShieldedDays(userId, days) {
  if (!days.length) return;
  await ActivityDay.bulkWrite(days.map((day) => ({
    updateOne: { filter: { userId, day }, update: { $set: { shielded: true } }, upsert: true },
  })));
}

// Everything an activity does to the user document. Runs again on a retry, so
// it only touches `user` and what it returns.
function applyToUser(user, activity, lines, now) {
  const today = dayKey(now, user.timezone);
  const startLevel = user.level || 1;
  const startRank = user.league || "Bronze";
  const active = countsForStreak(activity);
  const earned = { xp: 0, gems: activity.gems || 0, badges: [], goalReached: false };
  const entries = []; // extra ledger rows caused by this activity

  const streak = active ? extendStreak(user, today) : { extended: false, ...settleStreak(user, today) };

  const changes = statChangesFor(activity, { hour: localHour(now, user.timezone) });
  for (const [stat, by] of Object.entries(changes)) user.stats[stat] = (user.stats[stat] || 0) + by;
  if (streak.extended && streak.daysAway >= COMEBACK_DAYS) user.stats.comebacks += 1;
  if (activity.division != null) user.stats.bestDivision = Math.max(user.stats.bestDivision || 0, activity.division);
  if (activity.type === "quest") user.questsCompleted = (user.questsCompleted || 0) + 1;
  if (activity.shields) user.streakShields = Math.min(MAX_SHIELDS, (user.streakShields || 0) + activity.shields);

  if (user.today.day !== today) user.today = { day: today, xp: 0, goalMet: false };
  const addXp = (xp) => {
    user.xp = (user.xp || 0) + xp;
    user.today.xp += xp;
    user.level = levelFor(user.xp);
    earned.xp += xp;
  };
  addXp(lines.reduce((sum, line) => sum + line.xp, 0));

  // XP can reach the goal, the goal can earn a badge, and a badge pays XP, so
  // keep going until nothing new unlocks.
  let extraBadges = activity.languageCompleted ? [languageBadge(activity.language)] : [];
  for (let unlocked = true; unlocked; ) {
    unlocked = false;
    if (!user.today.goalMet && user.today.xp >= user.dailyGoal) {
      user.today.goalMet = true;
      user.stats.goalsReached = (user.stats.goalsReached || 0) + 1;
      earned.goalReached = unlocked = true;
      earned.gems += DAILY_GOAL_GEMS;
      entries.push({ currency: "gems", amount: DAILY_GOAL_GEMS, source: "goal", label: "Daily goal reached" });
    }
    for (const badge of [...extraBadges, ...findNewBadges(user)]) {
      if (!grantBadge(user, badge, now)) continue;
      const reward = BADGE_REWARDS[badge.rarity];
      unlocked = true;
      addXp(reward.xp);
      earned.gems += reward.gems;
      earned.badges.push({ title: badge.title, icon: badge.icon, rarity: badge.rarity, ...reward });
      entries.push(
        { currency: "xp", amount: reward.xp, source: "badge", label: badge.title },
        { currency: "gems", amount: reward.gems, source: "badge", label: badge.title },
      );
    }
    extraBadges = [];
  }

  user.league = rankFor(user.xp);
  const levelsGained = user.level - startLevel;
  if (levelsGained > 0) {
    const gems = levelsGained * GEMS_PER_LEVEL;
    earned.gems += gems;
    entries.push({ currency: "gems", amount: gems, source: "level", label: `Reached level ${user.level}` });
  }
  user.gems = (user.gems || 0) + earned.gems;

  return {
    today,
    active,
    entries,
    shieldedDays: streak.shieldedDays,
    rewards: {
      ...earned,
      lines: lines.map(({ label, xp }) => ({ label, xp })),
      level: levelsGained > 0 ? { from: startLevel, to: user.level, gems: levelsGained * GEMS_PER_LEVEL } : null,
      rank: user.league !== startRank ? { from: startRank, to: user.league } : null,
      streak: {
        current: user.dayStreak, extended: streak.extended, shieldsUsed: streak.shieldedDays.length, lost: streak.lost,
      },
      questsCompleted: [],
    },
  };
}

/**
 * Pay for one activity: XP, gems, streak, daily goal, badges and levels.
 * With a `key`, the same activity can never be paid twice.
 * @returns {Promise<{ duplicate: boolean, user: object, rewards: object|null, today?: string }>}
 */
export async function applyReward(userId, activity, { key, now = new Date() } = {}) {
  const lines = xpLinesFor(activity);
  const base = lines.map((l) => ({ currency: "xp", amount: l.xp, source: l.source, label: l.label }));
  if (activity.gems) base.push({ currency: "gems", amount: activity.gems, source: activity.type, label: activity.label || "" });

  // Reserve the key first; the unique index rejects a second attempt.
  let reserved = null;
  if (key && base.length) {
    try {
      reserved = await LedgerEntry.create({ ...base[0], userId, key, createdAt: now });
    } catch (err) {
      if (err.code !== 11000) throw err;
      return { duplicate: true, user: await User.findById(userId).select("-password"), rewards: null };
    }
  }

  let changed;
  try {
    changed = await changeUser(userId, (user) => applyToUser(user, activity, lines, now));
  } catch (err) {
    if (reserved) await LedgerEntry.deleteOne({ _id: reserved._id }).catch(() => {});
    throw err;
  }

  const { user, result } = changed;
  const { rewards, today, active, shieldedDays } = result;
  const rows = [...(reserved ? base.slice(1) : base), ...result.entries].map((e) => ({ ...e, userId, createdAt: now }));

  // The player has been paid. History and standings follow; a failure here is
  // logged rather than undoing the reward.
  const followUps = [
    rows.length && LedgerEntry.insertMany(rows),
    ActivityDay.updateOne({ userId, day: today }, { $inc: { xp: rewards.xp, actions: active ? 1 : 0 } }, { upsert: true }),
    markShieldedDays(userId, shieldedDays),
    rewards.xp > 0 && activity.type !== "grant" && addWeeklyXp(userId, rewards.xp, now),
  ];
  for (const outcome of await Promise.allSettled(followUps)) {
    if (outcome.status === "rejected") console.error("[Gamification] Follow-up failed:", outcome.reason);
  }
  return { duplicate: false, user, rewards, today };
}
