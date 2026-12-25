import mongoose from "mongoose";

// Append-only record of every XP / gem change. Totals on the user document are
// a running sum of these rows, so any balance can be explained or audited, and
// time-windowed boards ("this week") are plain aggregations.
const ledgerEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    currency: { type: String, enum: ["xp", "gems"], required: true },
    amount: { type: Number, required: true }, // negative when gems are spent
    source: { type: String, required: true }, // solve, chapter, match, quest...
    label: { type: String, default: "" },
    // Idempotency key: a reward that carries one can only ever be paid once.
    key: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

ledgerEntrySchema.index({ userId: 1, createdAt: -1 });
ledgerEntrySchema.index({ currency: 1, createdAt: -1 });
ledgerEntrySchema.index(
  { userId: 1, key: 1 },
  { unique: true, partialFilterExpression: { key: { $type: "string" } } },
);

export const LedgerEntry = mongoose.model("LedgerEntry", ledgerEntrySchema);
