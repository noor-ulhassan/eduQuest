import mongoose from "mongoose";

// Weekly divisions: players are grouped into small cohorts each week and
// compete on XP earned that week. weekKey is the UTC Monday (YYYY-MM-DD).
const divisionCohortSchema = new mongoose.Schema({
  weekKey: { type: String, required: true },
  division: { type: Number, required: true },
  size: { type: Number, default: 0 },
});
divisionCohortSchema.index({ weekKey: 1, division: 1, size: 1 });

const divisionMemberSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    weekKey: { type: String, required: true },
    cohortId: { type: mongoose.Schema.Types.ObjectId, ref: "DivisionCohort", required: true },
    division: { type: Number, required: true },
    xp: { type: Number, default: 0 },
    // Written once, after the week is over
    result: {
      type: new mongoose.Schema(
        {
          rank: Number,
          size: Number,
          outcome: { type: String, enum: ["promoted", "stayed", "demoted"] },
          nextDivision: Number,
          gems: Number,
        },
        { _id: false },
      ),
      default: null,
    },
    seen: { type: Boolean, default: false }, // has the user been shown the result?
  },
  { timestamps: true },
);
divisionMemberSchema.index({ userId: 1, weekKey: -1 }, { unique: true });
divisionMemberSchema.index({ cohortId: 1, xp: -1 });

export const DivisionCohort = mongoose.model("DivisionCohort", divisionCohortSchema);
export const DivisionMember = mongoose.model("DivisionMember", divisionMemberSchema);
