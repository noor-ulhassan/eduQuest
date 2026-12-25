import { Check } from "lucide-react";
import Gems from "@/components/gamification/Gems";
import { saveSettings } from "@/features/gamification/gamificationApi";
import { useGameAction } from "@/features/gamification/useGameAction";
import { useOverview } from "@/features/gamification/useGamification";

const RADIUS = 30;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const DailyGoal = () => {
  const { data } = useOverview();
  const changeGoal = useGameAction((dailyGoal) => saveSettings({ dailyGoal }));
  const goal = data?.goal;
  if (!goal) return <div className="h-[116px] w-full animate-pulse rounded-[2rem] border border-white/[0.07] bg-[#1a1730]" />;

  const done = goal.met || goal.xp >= goal.target;
  const fraction = done ? 1 : goal.xp / goal.target;

  return (
    <section aria-label="Daily goal" className="flex w-full items-center gap-4 rounded-[2rem] border border-white/[0.07] bg-[#1a1730] p-5">
      <div className="relative grid shrink-0 place-items-center">
        <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={`${goal.xp} of ${goal.target} XP today`}>
          <circle cx="36" cy="36" r={RADIUS} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="7" />
          <circle
            cx="36" cy="36" r={RADIUS} fill="none" strokeWidth="7" strokeLinecap="round" transform="rotate(-90 36 36)"
            stroke={done ? "#34d399" : "#f97316"} strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
            className="transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none"
          />
        </svg>
        <span className="absolute text-sm font-black tabular-nums text-white">
          {done ? <Check className="w-6 h-6 text-emerald-400" strokeWidth={3} aria-hidden="true" /> : `${Math.floor(fraction * 100)}%`}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white">{done ? "Daily goal reached" : "Daily goal"}</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          <span className="font-bold tabular-nums text-zinc-200">{goal.xp}</span> / {goal.target} XP
          {!done && <> for <Gems amount={goal.gems} /></>}
        </p>
        <label className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-500">
          Goal
          <select
            value={goal.target}
            disabled={changeGoal.isPending}
            onChange={(e) => changeGoal.mutate(Number(e.target.value))}
            className="rounded-md border border-white/10 bg-[#15132a] px-1.5 py-1 text-[11px] font-semibold text-zinc-300"
          >
            {goal.options.map((o) => <option key={o.xp} value={o.xp}>{o.name} ({o.xp} XP)</option>)}
          </select>
        </label>
      </div>
    </section>
  );
};

export default DailyGoal;
