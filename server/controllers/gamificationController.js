import mongoose from "mongoose";
import * as game from "../gamification/index.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const send = (res, data) => res.status(200).json(new ApiResponse(200, data));

export const getOverview = asyncHandler(async (req, res) => send(res, await game.getOverview(req.user._id)));

export const getDivision = asyncHandler(async (req, res) => send(res, await game.getDivision(req.user._id)));

export const dismissWeekResult = asyncHandler(async (req, res) => {
  await game.dismissWeekResult(req.user._id);
  return send(res, null);
});

export const getAchievements = asyncHandler(async (req, res) => {
  const user = await game.syncPlayer(req.user._id);
  return send(res, game.getAchievements(user));
});

export const getActivity = asyncHandler(async (req, res) => {
  const days = Math.min(366, Math.max(7, Number.parseInt(req.query.days, 10) || 365));
  return send(res, await game.getActivity(req.user, days));
});

export const getHistory = asyncHandler(async (req, res) => {
  const { before } = req.query;
  if (before !== undefined && !mongoose.isValidObjectId(before)) throw new ApiError(400, "Invalid cursor");
  return send(res, await game.getHistory(req.user._id, before));
});

export const buyItem = asyncHandler(async (req, res) => {
  const user = await game.buyItem(req.user._id, req.params.itemId);
  return send(res, { user: game.playerState(user) });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const { dailyGoal, activeTitle } = req.body;
  if (activeTitle !== undefined && typeof activeTitle !== "string") throw new ApiError(400, "Invalid title");
  const user = await game.updateSettings(req.user._id, { dailyGoal, activeTitle });
  return send(res, { user: game.playerState(user) });
});
