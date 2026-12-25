import { Flame, Shield } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buyItem } from "@/features/gamification/gamificationApi";
import { useGameAction } from "@/features/gamification/useGameAction";
import { toast } from "sonner";
import Gems from "./Gems";

const ICONS = { streak_shield: Shield, streak_repair: Flame };

export default function ShopDialog({ open, onOpenChange, overview }) {
  const purchase = useGameAction(buyItem, {
    onSuccess: (_, itemId) =>
      toast.success(itemId === "streak_repair" ? "Your streak is back!" : "Shield ready. It works on its own if you miss a day."),
  });
  if (!overview) return null;

  const { shop, streak, player } = overview;
  // Why an item can't be bought right now, if it can't
  const blockedReason = (item) => {
    if (item.id === "streak_shield" && streak.shields >= streak.maxShields) return `You have ${streak.maxShields} already`;
    if (item.id === "streak_repair" && !streak.repairable) return "No streak to repair";
    if (player.gems < item.price) return `${item.price - player.gems} more gems needed`;
    return null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dark max-w-md border-white/10 bg-[#15132a] text-white rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-8 text-lg">
            Gem shop <Gems amount={player.gems} className="text-base" />
          </DialogTitle>
          <DialogDescription className="text-zinc-400">
            Earn gems from daily goals, quest chests, badges, new levels and weekly divisions.
          </DialogDescription>
        </DialogHeader>

        <ul className="space-y-2.5">
          {shop.map((item) => {
            const Icon = ICONS[item.id];
            const blocked = blockedReason(item);
            return (
              <li key={item.id} className="flex items-center gap-3.5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                <div className="grid w-10 h-10 shrink-0 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{item.name}</p>
                  <p className="text-xs leading-snug text-zinc-400">
                    {item.id === "streak_repair" && streak.repairable
                      ? `Bring back your ${streak.repairable}-day streak.`
                      : item.description}
                  </p>
                  {blocked && <p className="mt-1 text-[11px] font-semibold text-zinc-500">{blocked}</p>}
                </div>
                <button
                  onClick={() => purchase.mutate(item.id)}
                  disabled={Boolean(blocked) || purchase.isPending}
                  aria-label={`Buy ${item.name} for ${item.price} gems`}
                  className="shrink-0 rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-sm transition-colors hover:bg-cyan-300/20 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-cyan-300/10"
                >
                  <Gems amount={item.price} />
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
