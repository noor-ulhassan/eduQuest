import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { updateUserStats } from "@/features/auth/authSlice";
import queryClient from "@/lib/queryClient";
import { store } from "@/store/store";
import {
  fetchAchievements, fetchActivity, fetchDivision, fetchHistory, fetchOverview,
} from "./gamificationApi";

const MINUTE = 60 * 1000;

// Keyed by account, so signing in as someone else never shows cached data.
function useAccountQuery(name, queryFn, options = {}) {
  const account = useSelector((state) => state.auth.user?.email);
  return useQuery({
    queryKey: ["gamification", account, ...[].concat(name)],
    queryFn,
    enabled: Boolean(account),
    staleTime: MINUTE,
    ...options,
  });
}

/** Streak, goal, quests, division and gems: everything on the dashboard. */
export const useOverview = () =>
  useAccountQuery("overview", async () => {
    const overview = await fetchOverview();
    store.dispatch(updateUserStats(overview.player));
    return overview;
  });

export const useDivision = (enabled = true) => {
  const account = useSelector((state) => state.auth.user?.email);
  return useAccountQuery("division", fetchDivision, { enabled: Boolean(account) && enabled });
};
export const useAchievements = () => useAccountQuery("achievements", fetchAchievements);
export const useActivity = (days = 365) => useAccountQuery(["activity", days], () => fetchActivity(days));

/** XP and gem history, newest first, loaded a page at a time. */
export function useRewardHistory() {
  const account = useSelector((state) => state.auth.user?.email);
  return useInfiniteQuery({
    queryKey: ["gamification", account, "history"],
    queryFn: ({ pageParam }) => fetchHistory(pageParam),
    initialPageParam: undefined,
    getNextPageParam: (page) => (page.hasMore ? page.entries.at(-1)._id : undefined),
    enabled: Boolean(account),
    staleTime: MINUTE,
  });
}

/** Refetch gamification data after something changed it. */
export const refreshGamification = () => {
  queryClient.invalidateQueries({ queryKey: ["gamification"] });
  queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
};
