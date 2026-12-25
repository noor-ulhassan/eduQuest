import { LedgerEntry } from "../models/LedgerEntry.js";
import { UserQuestProgress } from "../models/UserQuestProgress.model.js";
import { ApiError } from "../utils/ApiError.js";
import { addDays, dayKey, startOfDay, weekKey } from "./calendar.js";
import { QUEST_SWAP_PRICE } from "./economy.js";
import {
  CHEST_GEMS, FREE_SWAPS_PER_DAY, PERIODS, advanceQuests, alternativeQuest, drawQuests, getQuest,
} from "./quests.js";
import { applyReward, changeUser } from "./rewards.js";

const MAX_ATTEMPTS = 5;

function periodKeyFor(period, user, now) {
  const today = dayKey(now, user.timezone);
  return period === "weekly" ? weekKey(today) : today;
}

const payQuest = (userId, def, periodKey, now) =>
  applyReward(
    userId,
    { type: "quest", label: def.title, xp: def.xp, shields: def.shields || 0 },
    { key: `quest:${def.period}:${periodKey}:${def.id}`, now },
  );

/**
 * The user's quests for the current period. When a period has ended its quests
 * are replaced, and rewards that were completed but not collected are paid out
 * so nothing earned is lost.
 * @returns {Promise<{ doc: object, carried: { count: number, xp: number } }>}
 */
export async function loadQuests(user, period, now = new Date()) {
  const userId = user._id;
  const periodKey = periodKeyFor(period, user, now);
  const fresh = () => ({
    periodKey, quests: drawQuests(String(userId), period, periodKey), swapsUsed: 0, chestClaimed: false,
  });
  const carried = { count: 0, xp: 0 };

  let doc = await UserQuestProgress.findOne({ userId, type: period });
  if (!doc) {
    try {
      doc = await UserQuestProgress.create({ userId, type: period, ...fresh() });
    } catch (err) {
      if (err.code !== 11000) throw err;
      doc = await UserQuestProgress.findOne({ userId, type: period });
    }
  }

  // Only ever roll forward, so changing timezone can't re-draw today's quests.
  if (!doc.periodKey || doc.periodKey < periodKey) {
    const previous = await UserQuestProgress.findOneAndUpdate(
      { _id: doc._id, periodKey: doc.periodKey ?? null },
      { $set: fresh(), $inc: { __v: 1 } },
      { new: false },
    );
    for (const entry of previous?.quests || []) {
      const def = entry.completed && !entry.claimed && getQuest(entry.id);
      if (!def) continue;
      const paid = await payQuest(userId, def, previous.periodKey || "v1", now);
      if (!paid.duplicate) {
        carried.count += 1;
        carried.xp += def.xp;
      }
    }
    doc = await UserQuestProgress.findById(doc._id);
  }
  return { doc, carried };
}

/** Move both quest lists forward. @returns {Promise<object[]>} quests completed */
export async function advanceUserQuests(user, activity, now = new Date()) {
  const completed = [];
  for (const period of PERIODS) {
    for (let attempt = 1; ; attempt++) {
      const { doc } = await loadQuests(user, period, now);
      const done = advanceQuests(doc.quests, activity);
      if (!doc.isModified()) break;
      try {
        await doc.save();
        completed.push(...done);
        break;
      } catch (err) {
        if (err.name !== "VersionError" || attempt >= MAX_ATTEMPTS) throw err;
      }
    }
  }
  return completed;
}

const describeQuest = (entry) => {
  const def = getQuest(entry.id);
  return {
    id: def.id, title: def.title, description: def.description, icon: def.icon, period: def.period,
    target: def.target, xp: def.xp, shields: def.shields || 0,
    progress: entry.progress, completed: entry.completed, claimed: entry.claimed,
    swappable: def.period === "daily" && !entry.completed && Boolean(alternativeQuest(def.id)),
  };
};

export function describeQuests(doc, user) {
  const { type: period, periodKey } = doc;
  const quests = doc.quests.filter((q) => getQuest(q.id)).map(describeQuest);
  const complete = quests.length > 0 && quests.every((q) => q.completed);
  return {
    period,
    quests,
    resetsAt: startOfDay(addDays(periodKey, period === "weekly" ? 7 : 1), user.timezone),
    chest: { gems: CHEST_GEMS[period], ready: complete && !doc.chestClaimed, claimed: doc.chestClaimed },
    ...(period === "daily" && { swapPrice: doc.swapsUsed < FREE_SWAPS_PER_DAY ? 0 : QUEST_SWAP_PRICE }),
  };
}

// Mark something as collected, pay for it, and undo the mark if paying fails.
// `$inc: __v` makes any quest update in flight reload before saving.
async function collect(filter, set, unset, pay) {
  const { modifiedCount } = await UserQuestProgress.updateOne(filter, { $set: set, $inc: { __v: 1 } });
  if (!modifiedCount) throw new ApiError(409, "Reward already collected");
  try {
    return await pay();
  } catch (err) {
    await UserQuestProgress.updateOne({ ...filter, ...set }, { $set: unset, $inc: { __v: 1 } }).catch(() => {});
    throw err;
  }
}

export async function claimQuest(user, questId, now = new Date()) {
  const def = getQuest(questId);
  if (!def) throw new ApiError(404, "Quest not found");
  const { doc } = await loadQuests(user, def.period, now);
  const index = doc.quests.findIndex((q) => q.id === questId);
  if (index === -1) throw new ApiError(404, "Quest not found");
  if (!doc.quests[index].completed) throw new ApiError(400, "Quest not completed yet");

  const claimed = `quests.${index}.claimed`;
  return collect(
    { _id: doc._id, periodKey: doc.periodKey, [`quests.${index}.id`]: questId, [claimed]: false },
    { [claimed]: true },
    { [claimed]: false },
    () => payQuest(user._id, def, doc.periodKey, now),
  );
}

export async function openChest(user, period, now = new Date()) {
  if (!PERIODS.includes(period)) throw new ApiError(400, "Unknown quest period");
  const { doc } = await loadQuests(user, period, now);
  if (!doc.quests.length || !doc.quests.every((q) => q.completed)) {
    throw new ApiError(400, "Complete every quest to open the chest");
  }
  return collect(
    { _id: doc._id, periodKey: doc.periodKey, chestClaimed: false },
    { chestClaimed: true },
    { chestClaimed: false },
    () => applyReward(
      user._id,
      { type: "chest", label: `${period === "daily" ? "Daily" : "Weekly"} quest chest`, gems: CHEST_GEMS[period] },
      { key: `chest:${period}:${doc.periodKey}`, now },
    ),
  );
}

/** Replace a daily quest. The first swap of the day is free. */
export async function swapQuest(user, questId, now = new Date()) {
  const { doc } = await loadQuests(user, "daily", now);
  const index = doc.quests.findIndex((q) => q.id === questId);
  if (index === -1) throw new ApiError(404, "Quest not found");
  if (doc.quests[index].completed) throw new ApiError(400, "This quest is already completed");
  const next = alternativeQuest(questId);
  if (!next) throw new ApiError(400, "This quest can't be swapped");

  const price = doc.swapsUsed < FREE_SWAPS_PER_DAY ? 0 : QUEST_SWAP_PRICE;
  if (price && (user.gems || 0) < price) throw new ApiError(400, "Not enough gems");

  doc.quests.set(index, next);
  doc.swapsUsed += 1;
  try {
    await doc.save(); // fails if the quest moved on or was swapped meanwhile
  } catch (err) {
    if (err.name === "VersionError") throw new ApiError(409, "Your quests just changed. Please try again.");
    throw err;
  }
  if (price) await spendGems(user._id, price, "quest_swap", "Quest swap");
  return doc;
}

/** Take gems from a user. `also` can change the user in the same save. */
export async function spendGems(userId, price, source, label, also = () => {}) {
  const changed = await changeUser(userId, (user) => {
    if ((user.gems || 0) < price) throw new ApiError(400, "Not enough gems");
    const result = also(user);
    user.gems -= price;
    return result;
  });
  await LedgerEntry.create({ userId, currency: "gems", amount: -price, source, label });
  return changed;
}
