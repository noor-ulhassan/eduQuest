import { DivisionCohort, DivisionMember } from "../models/Division.js";
import { addDays, dayKey, startOfDay, weekKey } from "./calendar.js";

// Weekly divisions. Players join a cohort with their first XP of the week and
// are ranked on XP earned that week. There is no scheduled job: once a week is
// over its standings can't change, so each player's result is worked out the
// next time they show up, and comes out the same whenever that happens.

export const DIVISIONS = ["Rookie", "Contender", "Challenger", "Elite", "Champion"];
export const COHORT_SIZE = 20;
const MIN_XP_TO_PROMOTE = 100;
const MIN_SIZE_TO_DEMOTE = 5;
const PLACE_GEMS = [100, 60, 30];
const PROMOTION_GEMS = 20;

export const currentWeek = (now = new Date()) => weekKey(dayKey(now, "UTC"));
export const weekEndsAt = (week) => startOfDay(addDays(week, 7), "UTC");

/** How many places at the top promote and at the bottom demote. */
export function zonesFor(size, division) {
  return {
    promote: division < DIVISIONS.length - 1 ? Math.max(1, Math.round(size * 0.25)) : 0,
    demote: division > 0 && size >= MIN_SIZE_TO_DEMOTE ? Math.round(size * 0.25) : 0,
  };
}

/** Final result for one player. */
export function resolveResult({ rank, size, xp, division }) {
  const { promote, demote } = zonesFor(size, division);
  let outcome = "stayed";
  if (rank <= promote && xp >= MIN_XP_TO_PROMOTE) outcome = "promoted";
  else if (rank > size - demote) outcome = "demoted";

  const nextDivision = division + (outcome === "promoted" ? 1 : outcome === "demoted" ? -1 : 0);
  // Podium gems need company: being first of one isn't a win.
  const placeGems = size >= 3 && xp > 0 ? PLACE_GEMS[rank - 1] || 0 : 0;
  return { rank, size, outcome, nextDivision, gems: placeGems + (outcome === "promoted" ? PROMOTION_GEMS : 0) };
}

const lastFinishedWeek = (userId, now) =>
  DivisionMember.findOne({ userId, weekKey: { $lt: currentWeek(now) } }).sort({ weekKey: -1 });

/**
 * Work out the user's most recent finished week, if that hasn't happened yet.
 * The caller must pay the returned result; it is only ever returned once.
 */
export async function settleLastWeek(userId, now = new Date()) {
  const last = await lastFinishedWeek(userId, now);
  if (!last || last.result) return null;

  const [ahead, size] = await Promise.all([
    DivisionMember.countDocuments({
      cohortId: last.cohortId,
      $or: [{ xp: { $gt: last.xp } }, { xp: last.xp, _id: { $lt: last._id } }],
    }),
    DivisionMember.countDocuments({ cohortId: last.cohortId }),
  ]);
  const result = resolveResult({ rank: ahead + 1, size, xp: last.xp, division: last.division });
  const { modifiedCount } = await DivisionMember.updateOne({ _id: last._id, result: null }, { $set: { result } });
  return modifiedCount === 1 ? { ...result, weekKey: last.weekKey } : null;
}

async function divisionOf(userId, now) {
  const last = await lastFinishedWeek(userId, now);
  return last ? last.result?.nextDivision ?? last.division : 0;
}

async function joinWeek(userId, week, now) {
  const division = await divisionOf(userId, now);
  const cohort = await DivisionCohort.findOneAndUpdate(
    { weekKey: week, division, size: { $lt: COHORT_SIZE } },
    { $inc: { size: 1 } },
    { upsert: true, new: true },
  );
  try {
    await DivisionMember.create({ userId, weekKey: week, cohortId: cohort._id, division });
  } catch (err) {
    // Two first rewards of the week at once: the other one joined already.
    await DivisionCohort.updateOne({ _id: cohort._id }, { $inc: { size: -1 } });
    if (err.code !== 11000) throw err;
  }
}

/** Add XP to the user's standing this week, joining a cohort if needed. */
export async function addWeeklyXp(userId, xp, now = new Date()) {
  const week = currentWeek(now);
  const add = () => DivisionMember.updateOne({ userId, weekKey: week }, { $inc: { xp } });
  if ((await add()).matchedCount) return;
  await joinWeek(userId, week, now);
  await add();
}

/** This week's table for the user's cohort. */
export async function getStandings(userId, now = new Date()) {
  const week = currentWeek(now);
  const me = await DivisionMember.findOne({ userId, weekKey: week }).lean();
  const division = me ? me.division : await divisionOf(userId, now);
  const members = me
    ? await DivisionMember.find({ cohortId: me.cohortId })
        .sort({ xp: -1, _id: 1 })
        .populate("userId", "name username avatarUrl level league activeTitle")
        .lean()
    : [];

  return {
    division: { index: division, name: DIVISIONS[division] },
    divisions: DIVISIONS,
    endsAt: weekEndsAt(week),
    zones: zonesFor(members.length, division),
    minPromoteXp: MIN_XP_TO_PROMOTE,
    members: members
      .filter((m) => m.userId) // deleted accounts
      .map((m, i) => ({ rank: i + 1, xp: m.xp, user: m.userId, isMe: String(m.userId._id) === String(userId) })),
  };
}

/** Last week's result, until the user has seen it. */
export async function getUnseenResult(userId, now = new Date()) {
  const last = await lastFinishedWeek(userId, now).lean();
  if (!last?.result || last.seen) return null;
  return { ...last.result, division: DIVISIONS[last.division], nextDivision: DIVISIONS[last.result.nextDivision] };
}

export const markResultSeen = (userId, now = new Date()) =>
  DivisionMember.updateMany({ userId, weekKey: { $lt: currentWeek(now) }, seen: false }, { $set: { seen: true } });
