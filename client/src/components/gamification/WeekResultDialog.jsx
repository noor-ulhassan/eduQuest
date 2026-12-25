import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dismissWeekResult } from "@/features/gamification/gamificationApi";
import { useGameAction } from "@/features/gamification/useGameAction";
import Gems from "./Gems";

const OUTCOMES = {
  promoted: { icon: ArrowUp, color: "text-emerald-400 bg-emerald-400/10", title: (r) => `You moved up to ${r.nextDivision}` },
  stayed: { icon: Equal, color: "text-zinc-300 bg-white/[0.06]", title: (r) => `You stay in ${r.nextDivision}` },
  demoted: { icon: ArrowDown, color: "text-orange-400 bg-orange-400/10", title: (r) => `You moved down to ${r.nextDivision}` },
};

/** Shown once, the first time the player opens the app after a week ends. */
export default function WeekResultDialog({ result }) {
  const dismiss = useGameAction(dismissWeekResult);
  if (!result) return null;
  const { icon: Icon, color, title } = OUTCOMES[result.outcome];

  return (
    <Dialog open={!dismiss.isPending && !dismiss.isSuccess} onOpenChange={(open) => !open && dismiss.mutate()}>
      <DialogContent className="dark max-w-sm border-white/10 bg-[#15132a] text-center text-white rounded-2xl">
        <div className={`mx-auto mt-2 grid w-14 h-14 place-items-center rounded-full ${color}`}>
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
        <DialogHeader className="sm:text-center">
          <DialogTitle className="text-xl">{title(result)}</DialogTitle>
          <DialogDescription className="text-zinc-400">
            You finished #{result.rank} of {result.size} in {result.division} last week.
          </DialogDescription>
        </DialogHeader>
        {result.gems > 0 && (
          <p className="text-sm text-zinc-300">You earned <Gems amount={result.gems} className="text-base" /></p>
        )}
        <button
          onClick={() => dismiss.mutate()}
          className="mx-auto rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-black text-white transition-colors hover:bg-orange-400"
        >
          Start this week
        </button>
      </DialogContent>
    </Dialog>
  );
}
