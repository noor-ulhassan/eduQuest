import { toast } from "sonner";
import { updateUserStats } from "@/features/auth/authSlice";
import { emit } from "@/lib/gamificationBus";
import { store } from "@/store/store";
import { refreshGamification } from "./useGamification";

const RARITY_ORDER = ["Legendary", "Epic", "Rare", "Common"];
const BADGES_SHOWN = 2; // one at a time on screen, so more would drag on

/**
 * Show what the player just earned. Every endpoint that pays rewards returns
 * the same `{ rewards, user }`, worked out on the server, so this is the only
 * place that turns rewards into animations and messages. Does nothing for
 * responses without rewards (null, or only an updated user).
 */
export function celebrate(result) {
  const { rewards, user } = result || {};
  if (user) store.dispatch(updateUserStats(user));
  if (!rewards) return;

  if (rewards.xp > 0) {
    // Badges pay XP too, so list them or the parts wouldn't add up to the total
    const lines = [...rewards.lines, ...rewards.badges.map(({ title, xp }) => ({ label: title, xp }))];
    emit({ type: "xp", amount: rewards.xp, lines });
  }
  if (rewards.level) emit({ type: "levelUp", level: rewards.level.to, gems: rewards.level.gems });
  if (rewards.rank) emit({ type: "rankUp", league: rewards.rank.to });

  const badges = [...rewards.badges].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
  badges.slice(0, BADGES_SHOWN).forEach((badge) => emit({ type: "badge", ...badge }));
  const more = badges.length - BADGES_SHOWN;
  if (more > 0) toast(`${more} more ${more === 1 ? "badge" : "badges"} earned. See them on your profile.`);

  if (rewards.goalReached) toast.success("Daily goal reached!");
  if (rewards.streak?.shieldsUsed) {
    const n = rewards.streak.shieldsUsed;
    toast(`${n === 1 ? "A streak shield" : `${n} streak shields`} kept your ${rewards.streak.current}-day streak alive.`);
  }
  rewards.questsCompleted?.forEach((quest) => toast.success(`Quest complete: ${quest.title}. Collect ${quest.xp} XP on the home page.`));

  refreshGamification();
}
