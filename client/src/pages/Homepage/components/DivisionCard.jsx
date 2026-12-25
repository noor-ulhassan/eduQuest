import { ChevronRight, Swords } from "lucide-react";
import { Link } from "react-router-dom";
import Countdown from "@/components/gamification/Countdown";
import { useOverview } from "@/features/gamification/useGamification";

/** This week's division at a glance; opens the leaderboard. */
const DivisionCard = () => {
  const { data } = useOverview();
  const division = data?.division;

  return (
    <Link
      to="/leaderboard"
      className="flex w-full items-center gap-3 rounded-2xl border border-yellow-500/25 bg-[#111] px-4 py-3.5 transition-colors hover:border-yellow-500/50"
    >
      <Swords className="w-6 h-6 shrink-0 text-yellow-500" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-black text-metallic">
          {division ? `${division.name} division` : "Leaderboard"}
        </span>
        <span className="block text-xs text-zinc-400">
          {!division && "See how you rank"}
          {division && !division.rank && "Earn XP to join this week"}
          {division?.rank && (
            <><span className="font-bold text-zinc-200">#{division.rank}</span> of {division.size} · <Countdown to={division.endsAt} prefix="ends in" /></>
          )}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 shrink-0 text-zinc-500" aria-hidden="true" />
    </Link>
  );
};

export default DivisionCard;
