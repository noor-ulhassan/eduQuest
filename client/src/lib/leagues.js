import { Trophy, Medal, Crown, Shield } from "lucide-react";

export const LEAGUE_LEVELS = [
  { name: "Bronze",      minXP: 0      },
  { name: "Silver",      minXP: 700    },
  { name: "Gold",        minXP: 2700   },
  { name: "Platinum",    minXP: 16200  },
  { name: "Diamond",     minXP: 63700  },
  { name: "Master",      minXP: 142450 },
  { name: "Grandmaster", minXP: 252450 },
];

export const LEAGUE_STYLE = {
  Grandmaster: { color: "text-red-400",     bar: "bg-red-400",     icon: Crown  },
  Master:      { color: "text-purple-400",  bar: "bg-purple-400",  icon: Crown  },
  Diamond:     { color: "text-cyan-400",    bar: "bg-cyan-400",    icon: Shield },
  Platinum:    { color: "text-emerald-400", bar: "bg-emerald-400", icon: Shield },
  Gold:        { color: "text-yellow-400",  bar: "bg-yellow-400",  icon: Trophy },
  Silver:      { color: "text-zinc-300",    bar: "bg-zinc-300",    icon: Medal  },
  Bronze:      { color: "text-orange-400",  bar: "bg-orange-400",  icon: Medal  },
};

export const getLeagueStyle = (league) =>
  LEAGUE_STYLE[league] ?? LEAGUE_STYLE.Bronze;

export const getLeagueProgress = (xp, league) => {
  const idx = LEAGUE_LEVELS.findIndex((l) => l.name === league);
  if (idx === -1 || idx === LEAGUE_LEVELS.length - 1)
    return { nextLeague: null, xpNeeded: 0, progress: 100 };
  const curr = LEAGUE_LEVELS[idx];
  const next = LEAGUE_LEVELS[idx + 1];
  const progress = ((xp - curr.minXP) / (next.minXP - curr.minXP)) * 100;
  return {
    nextLeague: next.name,
    xpNeeded: Math.max(0, next.minXP - xp),
    progress: Math.min(100, Math.max(0, progress)),
  };
};
