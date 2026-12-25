import { Gem } from "lucide-react";
import { useRewardHistory } from "@/features/gamification/useGamification";

const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS = [
  ["year", 365 * 86400],
  ["month", 30 * 86400],
  ["week", 7 * 86400],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
];

function timeAgo(isoDate) {
  const seconds = (Date.parse(isoDate) - Date.now()) / 1000;
  const match = UNITS.find(([, size]) => Math.abs(seconds) >= size);
  if (!match) return "just now";
  const [unit, size] = match;
  return relativeFormat.format(Math.trunc(seconds / size), unit);
}

function Amount({ currency, amount }) {
  const spent = amount < 0;
  const value = `${spent ? "-" : "+"}${Math.abs(amount).toLocaleString("en-US")}`;
  const isGems = currency === "gems";
  const color = spent ? "text-zinc-500" : isGems ? "text-cyan-400" : "text-orange-500";

  return (
    <span className={`flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums ${color}`}>
      {isGems ? (
        <>
          {value}
          <Gem className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">gems</span>
        </>
      ) : (
        `${value} XP`
      )}
    </span>
  );
}

const RewardHistory = () => {
  const { data, isPending, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useRewardHistory();
  const entries = data?.pages.flatMap((page) => page.entries) ?? [];

  const renderBody = () => {
    if (isPending) {
      return (
        <div role="status" aria-label="Loading rewards" className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      );
    }
    if (isError && !data) {
      return <p role="alert" className="text-sm text-zinc-500">Couldn&apos;t load your rewards. Try again later.</p>;
    }
    if (entries.length === 0) {
      return <p className="text-sm text-zinc-500">Your rewards will show up here.</p>;
    }

    return (
      <>
        <ul className="divide-y divide-white/5">
          {entries.map((entry) => (
            <li key={entry._id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-zinc-200">{entry.label}</p>
                <time dateTime={entry.createdAt} className="text-xs text-zinc-500">
                  {timeAgo(entry.createdAt)}
                </time>
              </div>
              <Amount currency={entry.currency} amount={entry.amount} />
            </li>
          ))}
        </ul>
        {hasNextPage && (
          <button
            type="button"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="mt-4 w-full rounded-xl border border-white/10 py-2 text-sm font-bold text-zinc-300 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60 disabled:opacity-50"
          >
            {isFetchingNextPage ? "Loading..." : "Show more"}
          </button>
        )}
      </>
    );
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#111111] p-4 sm:p-6">
      <h2 className="mb-4 font-bold text-metallic">XP and gems</h2>
      {renderBody()}
    </section>
  );
};

export default RewardHistory;
