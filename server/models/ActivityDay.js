import mongoose from "mongoose";

// One row per user per calendar day (in the user's own timezone). Drives the
// streak calendar and the activity heatmap.
const activityDaySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  day: { type: String, required: true }, // YYYY-MM-DD
  xp: { type: Number, default: 0 },
  actions: { type: Number, default: 0 }, // solves + chapters + matches + quizzes
  shielded: { type: Boolean, default: false }, // missed, but a shield covered it
});

activityDaySchema.index({ userId: 1, day: 1 }, { unique: true });

export const ActivityDay = mongoose.model("ActivityDay", activityDaySchema);
