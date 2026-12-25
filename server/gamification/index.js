import { ActivityDay } from "../models/ActivityDay.js";
import { LedgerEntry } from "../models/LedgerEntry.js";
import { ApiError } from "../utils/ApiError.js";
import { availableTitles, describeAchievements } from "./achievements.js";
import { addDays, dayKey, isValidTimezone, startOfDay, weekKey } from "./calendar.js";
import { getStandings, getUnseenResult, markResultSeen, settleLastWeek } from "./divisions.js";
import { DAILY_GOALS, DAILY_GOAL_GEMS, QUIZ_REWARDS_PER_DAY, SHOP } from "./economy.js";
import { advanceUserQuests, claimQuest, describeQuests, loadQuests, openChest, spendGems, swapQuest } from "./questService.js";
import { applyReward, changeUser, markShieldedDays, playerState } from "./rewards.js";
import { MAX_SHIELDS, canRepairStreak, repairStreak, settleStreak } from "./streak.js";

// Entry point for everything outside this folder.
export { claimQuest, describeQuests, openChest, playerState, swapQuest };
export { DAILY_GOALS } from "./economy.js";

async function payLastWeek(userId, now) {
  const result = await settleLastWeek(userId, now);
  if (!result) return;
  await applyReward(
    userId,
    { type: "division", label: `Weekly division: #${result.rank}`, gems: result.gems, division: result.nextDivision },
    { key: `division:${result.weekKey}`, now },
  );
}

/**
 * Record something the user did: a solve, chapter, match or quiz. Pays the
 * rewards and moves quests and weekly standings along.
 * @param {string} userId
 * @param {object} activity see xpLinesFor() in economy.js for the shapes
 * @param {{ key?: string, now?: Date }} [options] `key` makes it pay only once
 */
export async function recordActivity(userId, activity, { key, now = new Date() } = {}) {
  await payLastWeek(userId, now);
  const result = await applyReward(userId, activity, { key, now });
  if (result.duplicate) return result;

  try {
    const completed = await advanceUserQuests(
      result.user,
      { ...activity, earnedXp: result.rewards.xp, day: result.today },
      now,
    );
    result.rewards.questsCompleted = completed.map(({ id, title, period, xp }) => ({ id, title, period, xp }));
  } catch (err) {
    console.error("[Gamification] Quest update failed:", err);
  }
  return result;
}

/** Quizzes are marked in the browser, so only the first few each day pay. */
export async function recordQuiz(user, { documentId, percentage }, now = new Date()) {
  const today = dayKey(now, user.timezone);
  const paidToday = await LedgerEntry.countDocuments({
    userId: user._id, source: "quiz", createdAt: { $gte: startOfDay(today, user.timezone) },
  });
  if (paidToday >= QUIZ_REWARDS_PER_DAY) return { duplicate: true, user, rewards: null };
  return recordActivity(user._id, { type: "quiz", percentage }, { key: `quiz:${documentId}:${today}`, now });
}

/**
 * Bring an account up to date when the app opens: timezone, lifetime counters
 * and a streak that may have ended or used a shield while the user was away.
 */
export async function syncPlayer(userId, { timezone, now = new Date() } = {}) {
  const { user, result: shieldedDays } = await changeUser(userId, (u) => {
    if (isValidTimezone(timezone)) u.timezone = timezone;
    return settleStreak(u, dayKey(now, u.timezone)).shieldedDays;
  });
  await markShieldedDays(userId, shieldedDays);
  return user;
}

function describeStreak(user, days, today) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  return {
    current: user.dayStreak,
    longest: user.longestStreak,
    shields: user.streakShields,
    maxShields: MAX_SHIELDS,
    activeToday: user.lastActiveDay === today && user.dayStreak > 0,
    endsAt: startOfDay(addDays(today, 1), user.timezone),
    repairable: canRepairStreak(user, today) ? user.lostStreak.days : 0,
    week: Array.from({ length: 7 }, (_, i) => {
      const day = addDays(weekKey(today), i);
      const row = byDay.get(day);
      return { day, active: (row?.actions || 0) > 0, shielded: Boolean(row?.shielded), isToday: day === today };
    }),
  };
}

/** Everything the dashboard shows, in one request. */
export async function getOverview(userId, now = new Date()) {
  await payLastWeek(userId, now);
  let user = await syncPlayer(userId, { now });
  const daily = await loadQuests(user, "daily", now);
  const weekly = await loadQuests(user, "weekly", now);
  const carried = { count: daily.carried.count + weekly.carried.count, xp: daily.carried.xp + weekly.carried.xp };
  if (carried.count) user = await syncPlayer(userId, { now }); // totals changed

  const today = dayKey(now, user.timezone);
  const [days, standings, lastWeek] = await Promise.all([
    ActivityDay.find({ userId, day: { $gte: weekKey(today) } }).lean(),
    getStandings(userId, now),
    getUnseenResult(userId, now),
  ]);
  const me = standings.members.find((m) => m.isMe);
  return {
    player: playerState(user),
    streak: describeStreak(user, days, today),
    goal: {
      target: user.dailyGoal, xp: user.today.day === today ? user.today.xp : 0,
      met: user.today.day === today && user.today.goalMet, gems: DAILY_GOAL_GEMS, options: DAILY_GOALS,
    },
    quests: { daily: describeQuests(daily.doc, user), weekly: describeQuests(weekly.doc, user) },
    division: {
      ...standings.division, endsAt: standings.endsAt, size: standings.members.length,
      rank: me?.rank || null, xp: me?.xp || 0, zones: standings.zones,
    },
    lastWeek,
    carried: carried.count ? carried : null,
    shop: Object.values(SHOP),
  };
}

export async function getDivision(userId, now = new Date()) {
  await payLastWeek(userId, now);
  return getStandings(userId, now);
}
export const dismissWeekResult = markResultSeen;

export const getAchievements = (user) => ({
  achievements: describeAchievements(user),
  // Finished languages have their own badges, outside the tiered tracks
  languages: user.badges.filter((b) => b.key?.startsWith("language:")).map(({ title, rarity, earnedAt }) => ({ title, rarity, earnedAt })),
  titles: availableTitles(user),
  activeTitle: user.activeTitle,
});

/** Days with activity, for the heatmap. */
export async function getActivity(user, days = 365, now = new Date()) {
  const today = dayKey(now, user.timezone);
  const from = addDays(today, -(days - 1));
  const rows = await ActivityDay.find({ userId: user._id, day: { $gte: from } })
    .select("-_id day xp actions shielded").sort({ day: 1 }).lean();
  return { from, to: today, days: rows };
}

const HISTORY_PAGE = 20;
/** Newest-first list of XP and gem changes. `before` is the last id seen. */
export async function getHistory(userId, before) {
  const rows = await LedgerEntry.find({ userId, ...(before && { _id: { $lt: before } }) })
    .select("currency amount source label createdAt").sort({ _id: -1 }).limit(HISTORY_PAGE + 1).lean();
  return { entries: rows.slice(0, HISTORY_PAGE), hasMore: rows.length > HISTORY_PAGE };
}

export async function buyItem(userId, itemId, now = new Date()) {
  const item = Object.hasOwn(SHOP, itemId) ? SHOP[itemId] : null;
  if (!item) throw new ApiError(404, "Item not found");
  const { user, result: repairedDays } = await spendGems(userId, item.price, item.id, item.name, (u) => {
    if (item.id === "streak_shield") {
      if ((u.streakShields || 0) >= MAX_SHIELDS) throw new ApiError(400, `You can hold ${MAX_SHIELDS} shields`);
      u.streakShields = (u.streakShields || 0) + 1;
      return [];
    }
    const today = dayKey(now, u.timezone);
    settleStreak(u, today);
    if (!canRepairStreak(u, today)) throw new ApiError(400, "There is no recent streak to repair");
    return repairStreak(u, today);
  });
  await markShieldedDays(userId, repairedDays);
  return user;
}

export async function updateSettings(userId, { dailyGoal, activeTitle }) {
  const { user } = await changeUser(userId, (u) => {
    if (dailyGoal !== undefined) {
      if (!DAILY_GOALS.some((g) => g.xp === dailyGoal)) throw new ApiError(400, "Unknown daily goal");
      u.dailyGoal = dailyGoal;
    }
    if (activeTitle !== undefined) {
      if (activeTitle !== "" && !availableTitles(u).includes(activeTitle)) {
        throw new ApiError(400, "You haven't earned that title");
      }
      u.activeTitle = activeTitle;
    }
  });
  return user;
}
