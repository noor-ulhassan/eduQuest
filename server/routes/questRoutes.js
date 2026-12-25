import express from "express";
import { claimReward, openQuestChest, swapDailyQuest } from "../controllers/questController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/claim", authenticate, claimReward);
router.post("/chest", authenticate, openQuestChest);
router.post("/swap", authenticate, swapDailyQuest);

export default router;
