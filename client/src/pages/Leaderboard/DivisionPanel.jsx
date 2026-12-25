import React, { Fragment } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";
import Countdown from "@/components/gamification/Countdown";
import { useDivision } from "@/features/gamification/useGamification";

const rulesText = ({ division, divisions, zones, minPromoteXp }) => {
  const rules = [];
  if (zones.promote > 0) {
    const next = divisions[division.index + 1];
    rules.push(
      `Top ${zones.promote} ${zones.promote === 1 ? "moves" : "move"} up${next ? ` to ${next}` : ""} (at least ${minPromoteXp} XP).`,
    );
  }
  if (zones.demote > 0) {
    rules.push(
      `Bottom ${zones.demote} ${zones.demote === 1 ? "moves" : "move"} down.`,
    );
  }
  return rules.join(" ");
};

const ZoneDivider = ({ label }) => (
  <div className="flex items-center gap-3 px-4 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">
    <span aria-hidden="true" className="h-px flex-1 bg-white/[0.06]" />
    {label}
    <span aria-hidden="true" className="h-px flex-1 bg-white/[0.06]" />
  </div>
);

const MemberRow = ({ member, delay }) => {
  const { rank, xp, isMe, user } = member;
  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay, duration: 0.2 }}
      className={cn(
        "grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3 px-4 h-[68px] rounded-xl border transition-all",
        isMe
          ? "bg-red-600/[0.05] border-red-500/20"
          : "bg-white/[0.02] border-transparent hover:border-white/[0.07]",
      )}
    >
      <span className="text-zinc-600 font-bold text-sm text-center">
        #{rank}
      </span>
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={
            user.avatarUrl ||
            `https://api.dicebear.com/7.x/avataaars/svg?seed=${user._id}`
          }
          alt=""
          className="w-10 h-10 rounded-full object-cover shrink-0"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <p
              className={cn(
                "font-bold text-sm truncate",
                isMe ? "text-red-400" : "text-white",
              )}
            >
              {user.username || user.name}
            </p>
            {isMe && (
              <span className="text-[9px] font-black tracking-widest text-red-500/70 uppercase shrink-0">
                You
              </span>
            )}
          </div>
          {user.activeTitle && (
            <p className="text-[10px] text-amber-400/80 truncate">
              {user.activeTitle}
            </p>
          )}
        </div>
      </div>
      <div className="text-right font-black text-sm tabular-nums text-metallic-orange">
        {xp.toLocaleString()} XP
      </div>
    </motion.div>
  );
};

const DivisionPanel = () => {
  const navigate = useNavigate();
  const { data, isError, refetch } = useDivision();

  if (!data) {
    if (isError) {
      return (
        <div role="alert" className="py-24 flex flex-col items-center gap-4">
          <p className="text-zinc-500 font-semibold text-sm">
            Couldn&apos;t load your division.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold border text-red-400 bg-red-600/10 border-red-500/30"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-1.5">
        {[...Array(7)].map((_, i) => (
          <div
            key={i}
            className="h-[68px] rounded-xl animate-pulse bg-white/[0.02] border border-white/[0.04]"
          />
        ))}
      </div>
    );
  }

  const { division, divisions, endsAt, zones, minPromoteXp, members } = data;
  // Mirrors the server: promotion needs a top place and enough XP.
  const lastUp = members.findLastIndex(
    (m) => m.rank <= zones.promote && m.xp >= minPromoteXp,
  );
  const firstDown =
    zones.demote > 0
      ? members.findIndex((m) => m.rank > members.length - zones.demote)
      : -1;
  // With no members yet there are no places to describe.
  const rules = members.length > 0 ? rulesText(data) : "";

  return (
    <section aria-label="Your division">
      <div className="mb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-2xl font-black text-metallic">
            {division.name} Division
          </h2>
          <span className="text-[11px] font-bold text-zinc-500">
            <Countdown to={endsAt} prefix="Ends in" />
          </span>
        </div>
        <ol className="grid grid-cols-5 gap-1.5">
          {divisions.map((name, i) => {
            const isCurrent = i === division.index;
            return (
              <li
                key={name}
                aria-current={isCurrent ? "step" : undefined}
                className="min-w-0"
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "h-1.5 rounded-full mb-1.5",
                    isCurrent ? "bg-red-500" : "bg-white/[0.06]",
                  )}
                />
                <span
                  className={cn(
                    "block truncate text-[10px] font-bold",
                    isCurrent ? "text-red-400" : "text-zinc-600",
                  )}
                >
                  {name}
                </span>
              </li>
            );
          })}
        </ol>
        {rules && <p className="text-zinc-500 text-sm mt-3">{rules}</p>}
      </div>

      {members.length === 0 ? (
        <div className="py-24 flex flex-col items-center gap-4 text-center">
          <Users aria-hidden="true" className="w-10 h-10 text-zinc-800" />
          <p className="text-zinc-600 font-semibold text-sm">
            Earn XP this week to join a division
          </p>
          <button
            type="button"
            onClick={() => navigate("/playground")}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold border text-red-400 bg-red-600/10 border-red-500/30"
          >
            Go to Playground
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {members.map((member, i) => (
            <Fragment key={member.user._id}>
              {i === firstDown && <ZoneDivider label="Moves down" />}
              <MemberRow member={member} delay={i * 0.025} />
              {i === lastUp && <ZoneDivider label="Moves up" />}
            </Fragment>
          ))}
        </div>
      )}
    </section>
  );
};

export default DivisionPanel;
