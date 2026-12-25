import mongoose from "mongoose";

const questEntrySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    progress: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    claimed: { type: Boolean, default: false },
    // Distinct values counted so far (languages, difficulties, days)
    seen: { type: [String], default: [] },
  },
  { _id: false },
);

const userQuestProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: { type: String, enum: ["daily", "weekly"], required: true },
    // First day of the period in the user's timezone (YYYY-MM-DD)
    periodKey: { type: String, default: null },
    quests: [questEntrySchema],
    swapsUsed: { type: Number, default: 0 },
    chestClaimed: { type: Boolean, default: false },
  },
  { timestamps: true, optimisticConcurrency: true },
);

// One document per user per period type; old period replaced on rollover
userQuestProgressSchema.index({ userId: 1, type: 1 }, { unique: true });

export const UserQuestProgress = mongoose.model(
  "UserQuestProgress",
  userQuestProgressSchema,
);
