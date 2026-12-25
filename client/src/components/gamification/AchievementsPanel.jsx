import { Lock } from "lucide-react";
import { useAchievements } from "@/features/gamification/useGamification";
import { cn } from "@/lib/utils";
import BadgeIcon from "./BadgeIcon";
import Gems from "./Gems";
import { RARITY_COLORS, progressOf } from "./achievementUtils";

/** Round emblem in the colour of the best tier earned. */
export function Emblem({ achievement, size = "w-12 h-12" }) {
  const best = achievement.tiers[achievement.tierReached - 1];
  const color = best && RARITY_COLORS[best.rarity];
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full border", size, !color && "border-dashed border-white/15 text-zinc-600")}
      style={color && { color, borderColor: `${color}66`, background: `${color}1f` }}
    >
      {color ? <BadgeIcon name={achievement.icon} className="w-1/2 h-1/2" /> : <Lock className="w-1/3 h-1/3" aria-hidden="true" />}
    </span>
  );
}

export function ProgressBar({ percent, label }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemax={100} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
      <div className="h-full rounded-full bg-orange-500 transition-[width] duration-700" style={{ width: `${percent}%` }} />
    </div>
  );
}

function AchievementRow({ achievement }) {
  const { next, percent } = progressOf(achievement);
  const best = achievement.tiers[achievement.tierReached - 1];

  return (
    <li className="flex items-center gap-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
      <Emblem achievement={achievement} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-bold text-white">
          {achievement.name}
          {best && <span className="text-xs font-semibold" style={{ color: RARITY_COLORS[best.rarity] }}>{best.title}</span>}
        </p>
        <p className="text-xs leading-snug text-zinc-400">{achievement.description}</p>
        {next && (
          <>
            <div className="mt-2 flex items-center gap-2.5">
              <ProgressBar percent={percent} label={`${achievement.name}: progress to ${next.title}`} />
              <span className="text-[11px] font-semibold tabular-nums text-zinc-400">{achievement.value}/{next.threshold}</span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500">
              Next: <span className="font-semibold text-zinc-300">{next.title}</span> +{next.reward.xp} XP <Gems amount={next.reward.gems} />
            </p>
          </>
        )}
        {!next && best && <p className="mt-1 text-[11px] font-semibold text-emerald-400">All tiers earned</p>}
      </div>
    </li>
  );
}

/** Every achievement with progress, grouped by category. */
export default function AchievementsPanel() {
  const { data, isLoading, isError } = useAchievements();
  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-white/[0.03]" />;
  if (isError || !data) return <p className="py-8 text-center text-sm text-zinc-400">Achievements couldn't be loaded. Please try again later.</p>;

  const categories = [...new Set(data.achievements.map((a) => a.category))];
  return (
    <div className="space-y-6">
      {data.languages.length > 0 && (
        <section>
          <h3 className="mb-2.5 text-sm font-bold text-zinc-300">Languages finished</h3>
          <ul className="flex flex-wrap gap-2">
            {data.languages.map((badge) => (
              <li key={badge.title} className="rounded-full border px-3 py-1 text-xs font-bold" style={{ color: RARITY_COLORS[badge.rarity], borderColor: `${RARITY_COLORS[badge.rarity]}66` }}>
                {badge.title}
              </li>
            ))}
          </ul>
        </section>
      )}
      {categories.map((category) => (
        <section key={category}>
          <h3 className="mb-2.5 text-sm font-bold text-zinc-300">{category}</h3>
          <ul className="grid gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
            {data.achievements.filter((a) => a.category === category).map((a) => <AchievementRow key={a.key} achievement={a} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
