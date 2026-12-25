export const RARITY_COLORS = { Common: "#a1a1aa", Rare: "#60a5fa", Epic: "#c084fc", Legendary: "#fbbf24" };

/** The next tier to earn and how close it is. */
export function progressOf(achievement) {
  const next = achievement.tiers.find((t) => !t.earned) || null;
  const percent = next ? Math.min(100, Math.floor((achievement.value / next.threshold) * 100)) : 100;
  return { next, percent };
}

/** Totals across all achievements. */
export function countTiers(achievements) {
  return {
    earned: achievements.reduce((sum, a) => sum + a.tierReached, 0),
    total: achievements.reduce((sum, a) => sum + a.tiers.length, 0),
  };
}
