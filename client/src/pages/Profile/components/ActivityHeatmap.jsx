import { useLayoutEffect, useRef } from "react";
import { useActivity } from "@/features/gamification/useGamification";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKS = 52;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SIDE_LABELS = ["M", "", "W", "", "F", "", ""];
const LEVEL_COLORS = [
  "rgba(255,255,255,.05)",
  "rgba(249,115,22,.25)",
  "rgba(249,115,22,.45)",
  "rgba(249,115,22,.7)",
  "#f97316",
];

// All date maths is in UTC, so the viewer's own timezone never shifts a day.
const parseDay = (day) => Date.parse(`${day}T00:00:00Z`);
const toDay = (time) => new Date(time).toISOString().slice(0, 10);

const formatDay = (day) => {
  const date = new Date(parseDay(day));
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};

const levelFor = (xp) => {
  if (xp >= 200) return 4;
  if (xp >= 100) return 3;
  if (xp >= 50) return 2;
  return xp > 0 ? 1 : 0;
};

const isActive = (entry) => Boolean(entry) && (entry.xp > 0 || entry.actions > 0);

/** The last 52 Monday-first weeks up to `to`. Days after `to` are null. */
function buildWeeks(to) {
  const end = parseDay(to);
  const daysSinceMonday = (new Date(end).getUTCDay() + 6) % 7;
  const start = end - (daysSinceMonday + (WEEKS - 1) * 7) * DAY_MS;

  return Array.from({ length: WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const time = start + (week * 7 + weekday) * DAY_MS;
      return time > end ? null : toDay(time);
    }),
  );
}

/** A month name over the first week that starts in it. */
function monthLabels(weeks) {
  const months = weeks.map((week) => new Date(parseDay(week[0])).getUTCMonth());
  return months.map((month, i) => {
    // A partial first month has no room for its name.
    if (i === 0) return months[2] === month ? MONTHS[month] : "";
    return month !== months[i - 1] ? MONTHS[month] : "";
  });
}

function Cell({ day, entry }) {
  if (!day) return <span className="h-2.5 w-2.5" />;

  const active = isActive(entry);
  const shieldOnly = Boolean(entry?.shielded) && !active;
  let title = `No activity on ${formatDay(day)}`;
  if (active) title = `${entry.xp.toLocaleString("en-US")} XP on ${formatDay(day)}`;
  else if (shieldOnly) title = `Streak shield used on ${formatDay(day)}`;

  return (
    <span
      title={title}
      className={`h-2.5 w-2.5 rounded-[2px] ${shieldOnly ? "ring-1 ring-inset ring-cyan-400" : ""}`}
      style={{ backgroundColor: LEVEL_COLORS[levelFor(entry?.xp ?? 0)] }}
    />
  );
}

const ActivityHeatmap = () => {
  const { data, isPending, isError } = useActivity(365);
  const scrollRef = useRef(null);

  // Start at the newest week when the grid is wider than the card.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [data?.to]);

  const renderBody = () => {
    if (isPending) {
      return (
        <div role="status" aria-label="Loading activity">
          <div className="h-32 animate-pulse rounded-lg bg-white/5" />
        </div>
      );
    }
    if (isError && !data) {
      return <p role="alert" className="text-sm text-zinc-500">Couldn&apos;t load your activity. Try again later.</p>;
    }

    const entries = new Map(data.days.map((entry) => [entry.day, entry]));
    const weeks = buildWeeks(data.to);
    const activeDays = data.days.filter(isActive).length;
    const totalXp = data.days.reduce((sum, entry) => sum + entry.xp, 0);
    const summary = `Active on ${activeDays} ${activeDays === 1 ? "day" : "days"} in the last year, ${totalXp.toLocaleString("en-US")} XP earned`;

    return (
      <>
        <p className="mb-4 text-sm text-zinc-400">{summary}</p>

        <div className="flex gap-2 text-[10px] leading-[10px] text-zinc-500">
          <div aria-hidden="true" className="grid shrink-0 grid-rows-[repeat(7,10px)] gap-0.5 pt-4">
            {SIDE_LABELS.map((label, i) => (
              <span key={i}>{label}</span>
            ))}
          </div>

          <div
            ref={scrollRef}
            tabIndex={0}
            role="group"
            aria-label="Activity calendar, scrolls sideways"
            className="min-w-0 flex-1 overflow-x-auto rounded pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60"
          >
            <div className="w-max">
              <div aria-hidden="true" className="grid h-4 grid-cols-[repeat(52,10px)] gap-x-0.5">
                {monthLabels(weeks).map((label, i) => (
                  <span key={i} className="whitespace-nowrap">{label}</span>
                ))}
              </div>
              <div role="img" aria-label={summary} className="grid grid-flow-col grid-rows-[repeat(7,10px)] gap-0.5">
                {weeks.flatMap((week, w) =>
                  week.map((day, d) => <Cell key={`${w}-${d}`} day={day} entry={entries.get(day)} />),
                )}
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="mt-2 flex items-center justify-end gap-1 text-[11px] text-zinc-500">
          <span className="mr-1">Less</span>
          {LEVEL_COLORS.map((color) => (
            <span key={color} className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: color }} />
          ))}
          <span className="ml-1">More</span>
        </div>
      </>
    );
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#111111] p-4 sm:p-6">
      <h2 className="mb-1 font-bold text-metallic">Activity</h2>
      {renderBody()}
    </section>
  );
};

export default ActivityHeatmap;
