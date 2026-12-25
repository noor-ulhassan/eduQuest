import { Gem } from "lucide-react";
import { cn } from "@/lib/utils";

/** A gem amount, e.g. a balance, price or reward. */
export default function Gems({ amount, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-black tabular-nums text-cyan-300", className)}>
      <Gem className="w-[1em] h-[1em]" aria-hidden="true" />
      {amount.toLocaleString()}
      <span className="sr-only"> gems</span>
    </span>
  );
}
