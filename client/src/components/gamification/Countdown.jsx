import { useEffect, useState } from "react";

const MINUTE = 60 * 1000;

function timeLeft(ms) {
  const total = Math.ceil(ms / MINUTE);
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** Time remaining until `to`, e.g. "Ends in 2d 4h". Updates every minute. */
export default function Countdown({ to, prefix = "" }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), MINUTE);
    return () => clearInterval(id);
  }, []);

  const end = new Date(to).getTime();
  if (Number.isNaN(end)) return null;

  const left = end - now;
  // "Ends in" reads as "Ends soon" once the time has passed.
  const text =
    left > 0
      ? `${prefix} ${timeLeft(left)}`
      : `${prefix.replace(/ in$/, "")} soon`;

  return <span className="tabular-nums">{text.trim()}</span>;
}
