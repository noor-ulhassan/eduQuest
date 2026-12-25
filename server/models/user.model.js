import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: { type: String, unique: true, sparse: true },
    name: String,
    email: { type: String, unique: true },
    password: { type: String, default: null },
    googleId: { type: String, default: null },
    avatarUrl: { type: String },

    bannerUrl: { type: String },
    provider: { type: String, enum: ["local", "google"], default: "local" },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    emailVerified: { type: Boolean, default: false },

    skills: [{ type: String, default: [] }],

    xp: {
      type: Number,
      default: 0,
    },
    level: {
      type: Number,
      default: 1,
    },
    league: {
      type: String,
      default: "Bronze",
    },
    gems: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Badge title shown next to the name (an earned Epic or Legendary badge)
    activeTitle: {
      type: String,
      default: "",
    },
    // Only read when filling `stats` for accounts from before gamification v2
    achievementProgress: {
      type: Map,
      of: Number,
      default: {},
    },
    badges: [
      {
        key: { type: String }, // "<track>:<tier>", absent on badges from before v2
        title: { type: String },
        icon: { type: String },
        rarity: { type: String, enum: ["Common", "Rare", "Epic", "Legendary"], default: "Common" },
        earnedAt: { type: Date, default: Date.now },
      },
    ],
    // Replaced by lastActiveDay; read once for older accounts
    lastSolvedDate: {
      type: Date,
      default: null,
    },
    dayStreak: {
      type: Number,
      default: 0,
    },
    questsCompleted: {
      type: Number,
      default: 0,
    },
    streakShields: {
      type: Number,
      default: 0,
      min: 0,
      max: 2,
    },

    // IANA zone reported by the browser; decides when "today" starts and ends
    timezone: { type: String, default: "UTC" },
    lastActiveDay: { type: String, default: null }, // YYYY-MM-DD, user's timezone
    longestStreak: { type: Number, default: 0 },
    // Most recent streak that was lost, so it can be repaired for a short time
    lostStreak: {
      type: new mongoose.Schema({ days: Number, lostOn: String }, { _id: false }),
      default: null,
    },

    dailyGoal: { type: Number, default: 50 },
    today: {
      day: { type: String, default: null },
      xp: { type: Number, default: 0 },
      goalMet: { type: Boolean, default: false },
    },

    // Lifetime counters behind achievements. Filled from history the first time
    // an older account is touched (see gamification/backfill.js).
    stats: {
      problemsSolved: { type: Number, default: 0 },
      hardSolved: { type: Number, default: 0 },
      hintFreeSolved: { type: Number, default: 0 },
      fastSolved: { type: Number, default: 0 },
      languagesMastered: { type: Number, default: 0 },
      chaptersCompleted: { type: Number, default: 0 },
      coursesCompleted: { type: Number, default: 0 },
      matchesPlayed: { type: Number, default: 0 },
      matchesWon: { type: Number, default: 0 },
      perfectMatches: { type: Number, default: 0 },
      quizzesTaken: { type: Number, default: 0 },
      goalsReached: { type: Number, default: 0 },
      nightSolves: { type: Number, default: 0 },
      comebacks: { type: Number, default: 0 },
      bestDivision: { type: Number, default: 0 },
    },
    statsReadyAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    // Two rewards landing at once must not overwrite each other's totals: a
    // save that touches these fields fails if someone else changed the document
    // first, and the reward pipeline then retries on fresh data.
    optimisticConcurrency: ["xp", "gems", "badges", "stats", "today", "dayStreak", "streakShields"],
  },
);

userSchema.index({ xp: -1 });

export const User = mongoose.model("User", userSchema);
