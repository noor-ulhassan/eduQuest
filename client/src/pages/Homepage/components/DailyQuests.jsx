import { Check, Loader2, RefreshCw, Shield, Shuffle } from "lucide-react";
import BadgeIcon from "@/components/gamification/BadgeIcon";
import Countdown from "@/components/gamification/Countdown";
import Gems from "@/components/gamification/Gems";
import { claimQuest, openChest, swapQuest } from "@/features/gamification/gamificationApi";
import { useGameAction } from "@/features/gamification/useGameAction";
import { useOverview } from "@/features/gamification/useGamification";
import { cn } from "@/lib/utils";

function QuestRow({ quest, swapPrice, onCollect, onSwap, busy }) {
  const ready = quest.completed && !quest.claimed;
  const percent = Math.round((quest.progress / quest.target) * 100);

  return (
    <li
      className={cn(
        "flex items-center gap-3.5 rounded-xl border p-3.5 transition-colors",
        ready ? "border-orange-500/40 bg-orange-500/[0.07]" : "border-white/[0.07] bg-white/[0.02]",
      )}
    >
      <div
        className={cn(
          "grid w-10 h-10 shrink-0 place-items-center rounded-xl",
          quest.claimed ? "bg-emerald-500/10 text-emerald-400" : ready ? "bg-orange-500/20 text-orange-400" : "bg-white/[0.05] text-zinc-400",
        )}
      >
        {quest.claimed ? <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" /> : <BadgeIcon name={quest.icon} className="w-5 h-5" />}
      </div>

      <div className="min-w-0 flex-1">
        <p className={cn("text-[13px] font-bold leading-tight", quest.claimed ? "text-zinc-500" : "text-white")}>{quest.title}</p>
        <p className="mt-0.5 text-xs leading-snug text-zinc-400">{quest.description}</p>
        {!quest.completed && (
          <div className="mt-2 flex items-center gap-2.5">
            <div
              role="progressbar" aria-label={quest.title} aria-valuenow={quest.progress} aria-valuemax={quest.target}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]"
            >
              <div className="h-full rounded-full bg-orange-500 transition-[width] duration-700" style={{ width: `${percent}%` }} />
            </div>
            <span className="text-[11px] font-semibold tabular-nums text-zinc-400">{quest.progress}/{quest.target}</span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {ready ? (
          <button
            onClick={() => onCollect(quest.id)}
            disabled={busy}
            className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-black text-white transition-colors hover:bg-orange-400 disabled:opacity-50"
          >
            Collect {quest.xp} XP
          </button>
        ) : (
          <span className={cn("text-xs font-black tabular-nums", quest.claimed ? "text-zinc-600" : "text-amber-400")}>
            {quest.claimed ? "Collected" : `+${quest.xp} XP`}
          </span>
        )}
        {quest.shields > 0 && !quest.claimed && (
          <span className="flex items-center gap-1 text-[11px] font-bold text-cyan-300">
            <Shield className="w-3 h-3" aria-hidden="true" /> +{quest.shields} shield
          </span>
        )}
        {quest.swappable && (
          <button
            onClick={() => onSwap(quest.id)}
            disabled={busy}
            title={swapPrice ? "Swap for a different quest" : "Swap for a different quest (one free swap a day)"}
            aria-label={`Swap ${quest.title} for a different quest, ${swapPrice ? `${swapPrice} gems` : "free"}`}
            className="flex items-center gap-1 text-[11px] font-semibold text-zinc-500 transition-colors hover:text-zinc-200 disabled:opacity-50"
          >
            <Shuffle className="w-3 h-3" aria-hidden="true" /> Swap {swapPrice > 0 && <Gems amount={swapPrice} />}
          </button>
        )}
      </div>
    </li>
  );
}

function Chest({ chest, period, done, total, onOpen, busy }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/[0.03] px-3.5 py-3">
      <img
        src="/chest.gif" alt="" width={36} height={36}
        className={cn("shrink-0", !chest.ready && "opacity-40 grayscale")}
      />
      <p className="min-w-0 flex-1 text-xs text-zinc-400">
        {chest.claimed ? "Chest opened. New quests soon." : chest.ready ? "All quests done!" : `Finish all ${total} for a bonus chest (${done}/${total})`}
      </p>
      {chest.ready ? (
        <button
          onClick={() => onOpen(period)}
          disabled={busy}
          className="shrink-0 rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-xs font-black transition-colors hover:bg-cyan-300/20 disabled:opacity-50"
        >
          Open for <Gems amount={chest.gems} />
        </button>
      ) : (
        !chest.claimed && <Gems amount={chest.gems} className="shrink-0 text-xs opacity-60" />
      )}
    </div>
  );
}

function QuestList({ title, list, actions, busy }) {
  const done = list.quests.filter((q) => q.completed).length;
  return (
    <section aria-label={title} className="p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-extrabold text-metallic">{title}</h3>
        <span className="text-xs text-zinc-500"><Countdown to={list.resetsAt} prefix="New in" /></span>
      </div>
      <ul className="space-y-2.5">
        {list.quests.map((quest) => (
          <QuestRow key={quest.id} quest={quest} swapPrice={list.swapPrice} onCollect={actions.collect} onSwap={actions.swap} busy={busy} />
        ))}
      </ul>
      <Chest chest={list.chest} period={list.period} done={done} total={list.quests.length} onOpen={actions.open} busy={busy} />
    </section>
  );
}

const DailyQuests = () => {
  const { data, isLoading, refetch } = useOverview();
  const collect = useGameAction(claimQuest);
  const open = useGameAction(openChest);
  const swap = useGameAction(swapQuest);
  const busy = collect.isPending || open.isPending || swap.isPending;

  if (!data) {
    return (
      <div className="grid min-h-64 w-full place-items-center rounded-[2rem] border border-white/[0.07] bg-[#1a1730] p-8">
        {isLoading ? (
          <Loader2 className="w-6 h-6 animate-spin text-zinc-500" aria-label="Loading quests" />
        ) : (
          <div className="text-center">
            <p className="text-sm font-bold text-white">Couldn't load your quests</p>
            <button onClick={() => refetch()} className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-white/10">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Try again
            </button>
          </div>
        )}
      </div>
    );
  }

  const actions = { collect: collect.mutate, open: open.mutate, swap: swap.mutate };
  return (
    <div className="w-full overflow-hidden rounded-[2rem] border border-white/[0.07] bg-[#1a1730]">
      <div className="grid divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x md:divide-y-0">
        <QuestList title="Daily quests" list={data.quests.daily} actions={actions} busy={busy} />
        <QuestList title="Weekly quests" list={data.quests.weekly} actions={actions} busy={busy} />
      </div>
    </div>
  );
};

export default DailyQuests;
