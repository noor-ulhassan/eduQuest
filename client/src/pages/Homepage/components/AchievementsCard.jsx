import { useState } from "react";
import { ChevronRight } from "lucide-react";
import AchievementsPanel, { Emblem, ProgressBar } from "@/components/gamification/AchievementsPanel";
import { countTiers, progressOf } from "@/components/gamification/achievementUtils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAchievements } from "@/features/gamification/useGamification";

const SHOWN = 4;

/** The achievements closest to being earned, with the full list one click away. */
const AchievementsCard = () => {
  const [open, setOpen] = useState(false);
  const { data } = useAchievements();
  const achievements = data?.achievements || [];
  const { earned, total } = countTiers(achievements);
  const closest = achievements
    .map((achievement) => ({ achievement, ...progressOf(achievement) }))
    .filter(({ achievement, next }) => next && !(achievement.secret && !achievement.tierReached))
    .sort((a, b) => b.percent - a.percent)
    .slice(0, SHOWN);

  return (
    <section aria-label="Achievements" className="w-full rounded-[2rem] border border-white/[0.07] bg-[#1a1730] p-6">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-base font-bold text-metallic">Almost earned</h2>
        {total > 0 && <span className="text-xs font-semibold tabular-nums text-zinc-400">{earned} of {total} badges</span>}
      </div>

      {data ? (
        <ul className="space-y-4">
          {closest.map(({ achievement, next, percent }) => (
            <li key={achievement.key} className="flex items-center gap-3">
              <Emblem achievement={achievement} size="w-10 h-10" />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 text-[13px] font-bold text-white">
                  <span className="truncate">{next.title}</span>
                  <span className="shrink-0 text-[11px] font-semibold tabular-nums text-zinc-400">{achievement.value}/{next.threshold}</span>
                </p>
                <p className="mb-1.5 truncate text-[11px] text-zinc-500">{achievement.description}</p>
                <ProgressBar percent={percent} label={`Progress to ${next.title}`} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="h-52 animate-pulse rounded-xl bg-white/[0.03]" />
      )}

      <button
        onClick={() => setOpen(true)}
        className="mt-5 flex w-full items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] py-2.5 text-xs font-bold text-zinc-200 transition-colors hover:bg-white/[0.07]"
      >
        See all achievements <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="dark max-h-[85vh] max-w-2xl overflow-y-auto border-white/10 bg-[#15132a] text-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg">Achievements</DialogTitle>
            <DialogDescription className="text-zinc-400">{earned} of {total} badges earned</DialogDescription>
          </DialogHeader>
          <AchievementsPanel />
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default AchievementsCard;
