import { claimQuest, describeQuests, openChest, playerState, swapQuest } from "../gamification/index.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

// Quests themselves are part of GET /gamification/overview.
const requireId = (value, name) => {
  if (typeof value !== "string" || !value) throw new ApiError(400, `${name} is required`);
  return value;
};

const sendRewards = (res, { duplicate, user, rewards }) => {
  if (duplicate) throw new ApiError(409, "Reward already collected");
  return res.status(200).json(new ApiResponse(200, { rewards, user: playerState(user) }));
};

export const claimReward = asyncHandler(async (req, res) => {
  const questId = requireId(req.body.questId, "questId");
  return sendRewards(res, await claimQuest(req.user, questId));
});

export const openQuestChest = asyncHandler(async (req, res) => {
  const period = requireId(req.body.period, "period");
  return sendRewards(res, await openChest(req.user, period));
});

export const swapDailyQuest = asyncHandler(async (req, res) => {
  const questId = requireId(req.body.questId, "questId");
  const doc = await swapQuest(req.user, questId);
  return res.status(200).json(new ApiResponse(200, { daily: describeQuests(doc, req.user) }));
});
