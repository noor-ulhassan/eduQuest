import { Check, Flame, Shield } from "lucide-react";
import { useSelector } from "react-redux";
import Countdown from "@/components/gamification/Countdown";
import { useOverview } from "@/features/gamification/useGamification";
import { cn } from "@/lib/utils";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function DayDot({ day, index }) {
  const state = day.active ? "active" : day.shielded ? "covered by a shield" : day.isToday ? "today, not active yet" : "not active";
  return (
    <li className="flex flex-col items-center gap-1.5">
      <span
        title={`${DAY_NAMES[index]}: ${state}`}
        className={cn(
          "grid w-8 h-8 place-items-center rounded-full border-2",
          day.active && "border-orange-400 bg-orange-500 text-white",
          !day.active && day.shielded && "border-cyan-400/60 bg-cyan-400/15 text-cyan-300",
          !day.active && !day.shielded && "border-white/10 text-transparent",
          !day.active && day.isToday && "border-dashed border-orange-400/70",
        )}
      >
        {day.shielded && !day.active ? <Shield className="w-4 h-4" aria-hidden="true" /> : <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" />}
        <span className="sr-only">{`${DAY_NAMES[index]}: ${state}`}</span>
      </span>
      <span aria-hidden="true" className={cn("text-[10px] font-bold", day.isToday ? "text-orange-400" : "text-zinc-500")}>
        {DAY_LETTERS[index]}
      </span>
    </li>
  );
}

function Status({ streak }) {
  if (streak.repairable && !streak.current) return `Your ${streak.repairable}-day streak ended. You can still repair it.`;
  if (streak.activeToday) return "You're done for today. Come back tomorrow.";
  if (!streak.current) return "Finish a problem, lesson, quiz or match to start a streak.";
  return <>Learn something today to keep it. <Countdown to={streak.endsAt} prefix="Time left:" /></>;
}

const Streak = ({ onOpenShop }) => {
  const user = useSelector((state) => state.auth.user);
  const { data } = useOverview();
  const streak = data?.streak;
  const current = streak?.current ?? user?.dayStreak ?? 0;
  const lit = streak?.activeToday;

  return (
    <section aria-label="Day streak" className="w-full rounded-[2rem] border border-white/[0.07] bg-[#1a1730] p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {/* Lit once today counts, dim until then */}
          <Flame className={cn("w-9 h-9 transition-colors", lit ? "fill-orange-500 text-orange-400" : "text-zinc-600")} aria-hidden="true" />
          <p className="leading-none">
            <span className="text-4xl font-bold text-metallic tabular-nums">{current}</span>
            <span className="ml-1.5 text-xs font-bold text-zinc-400">day streak</span>
          </p>
        </div>
        {streak && streak.longest > current && (
          <p className="text-right text-[11px] font-semibold leading-tight text-zinc-500">
            Best<br /><span className="text-sm text-zinc-300 tabular-nums">{streak.longest}</span>
          </p>
        )}
      </div>

      <p className="mb-4 mt-3 min-h-9 text-[13px] leading-snug text-zinc-400">{streak && <Status streak={streak} />}</p>

      <ol className="flex justify-between">
        {(streak?.week || DAY_LETTERS.map(() => ({}))).map((day, i) => <DayDot key={i} day={day} index={i} />)}
      </ol>

      {streak && (
        <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
            <Shield className={cn("w-4 h-4", streak.shields ? "fill-cyan-400/20 text-cyan-300" : "text-zinc-600")} aria-hidden="true" />
            {streak.shields} of {streak.maxShields} shields
          </p>
          <button onClick={onOpenShop} className="text-xs font-bold text-cyan-300 hover:text-cyan-200">
            {streak.repairable ? "Repair streak" : streak.shields < streak.maxShields ? "Get a shield" : "Gem shop"}
          </button>
        </div>
      )}
    </section>
  );
};

export default Streak;
