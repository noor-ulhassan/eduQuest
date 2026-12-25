export const LEAGUES = [
  { rank: "Bronze",      minXP: 0 },
  { rank: "Silver",      minXP: 700 },
  { rank: "Gold",        minXP: 2700 },
  { rank: "Platinum",    minXP: 16200 },
  { rank: "Diamond",     minXP: 63700 },
  { rank: "Master",      minXP: 142450 },
  { rank: "Grandmaster", minXP: 252450 },
];

export const getXPForLevel = (level) => {
  if (level <= 1) return 0;
  return 25 * (level - 1) * (level + 2);
};

export const getLevelFromXP = (xp) => {
  if (!xp || xp <= 0) return 1;
  return Math.max(1, Math.floor((-1 + Math.sqrt(9 + (4 * xp) / 25)) / 2));
};

export const calculateRank = (xp) => {
  let currentRank = "Bronze";
  for (const league of LEAGUES) {
    if (xp >= league.minXP) {
      currentRank = league.rank;
    } else {
      break;
    }
  }
  return currentRank;
};
