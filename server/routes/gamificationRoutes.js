import express from "express";
import {
  buyItem, dismissWeekResult, getAchievements, getActivity, getDivision, getHistory, getOverview, updateSettings,
} from "../controllers/gamificationController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(authenticate);

router.get("/overview", getOverview);
router.get("/achievements", getAchievements);
router.get("/activity", getActivity);
router.get("/history", getHistory);
router.get("/division", getDivision);
router.post("/division/seen", dismissWeekResult);
router.post("/shop/:itemId", buyItem);
router.patch("/settings", updateSettings);

export default router;
