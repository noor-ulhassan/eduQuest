import { addDays, daysBetween } from "./calendar.js";

// Streak rules. Pure functions over a user-shaped object: they change the
// streak fields in place and never touch the database.

export const MAX_SHIELDS = 2;
export const REPAIR_WINDOW_DAYS = 2; // how long a lost streak can be bought back

/**
 * Bring a streak up to date for `today` without adding activity: spend shields
 * on missed days, or end the streak if there aren't enough.
 * @returns {{ shieldedDays: string[], lost: number }}
 */
export function settleStreak(user, today) {
  const result = { shieldedDays: [], lost: 0 };
  if (!user.lastActiveDay || !user.dayStreak) return result;

  const missed = daysBetween(user.lastActiveDay, today) - 1;
  if (missed <= 0) return result;

  if (missed <= (user.streakShields || 0)) {
    for (let i = 1; i <= missed; i++) result.shieldedDays.push(addDays(user.lastActiveDay, i));
    user.streakShields -= missed;
    user.lastActiveDay = addDays(today, -1);
    return result;
  }

  result.lost = user.dayStreak;
  user.lostStreak = { days: user.dayStreak, lostOn: addDays(user.lastActiveDay, 1) };
  user.dayStreak = 0;
  return result;
}

/**
 * Count activity on `today`. Repeat activity on the same day changes nothing.
 * @returns {{ extended: boolean, shieldedDays: string[], lost: number, daysAway: number }}
 */
export function extendStreak(user, today) {
  const daysAway = user.lastActiveDay ? Math.max(0, daysBetween(user.lastActiveDay, today) - 1) : 0;
  const settled = settleStreak(user, today);

  // Same day, or the clock moved back (travelling west): already counted.
  const alreadyCounted =
    user.lastActiveDay && user.dayStreak > 0 && daysBetween(user.lastActiveDay, today) <= 0;
  if (alreadyCounted) return { extended: false, ...settled, daysAway };

  user.dayStreak = (user.dayStreak || 0) + 1;
  user.lastActiveDay = today;
  user.longestStreak = Math.max(user.longestStreak || 0, user.dayStreak);
  return { extended: true, ...settled, daysAway };
}

export function canRepairStreak(user, today) {
  const lost = user.lostStreak;
  if (!lost?.days || !lost.lostOn) return false;
  return daysBetween(lost.lostOn, today) <= REPAIR_WINDOW_DAYS;
}

/** Restore the last lost streak. @returns {string[]} the days it covers */
export function repairStreak(user, today) {
  const { days, lostOn } = user.lostStreak;
  const activeToday = user.lastActiveDay === today && user.dayStreak > 0;
  user.dayStreak = days + (activeToday ? user.dayStreak : 0);
  if (!activeToday) user.lastActiveDay = addDays(today, -1);
  user.longestStreak = Math.max(user.longestStreak || 0, user.dayStreak);
  user.lostStreak = null;

  const covered = [];
  for (let day = lostOn; daysBetween(day, today) > 0; day = addDays(day, 1)) covered.push(day);
  return covered;
}
