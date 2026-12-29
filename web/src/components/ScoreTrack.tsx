import type { ReactNode } from "react";
import { pct } from "@/lib/api";
import type { Stage } from "@/lib/swapExample";
import { trainingRun } from "@/lib/training";

// The score over the whole exam, on one line, with the big model as the mark to reach.
export function ScoreTrack({ stage }: { stage: Stage }) {
  const { student, big } = trainingRun.models;
  const score = stage === "before" ? student.before!.score : student.after.score;
  return (
    <div className="grid items-center gap-x-12 gap-y-6 border-t border-white/10 p-6 sm:p-8 lg:grid-cols-[auto_1fr]">
      <p className="flex items-center gap-5">
        <span className="min-w-[3.1em] text-[44px] leading-none font-medium tracking-[-0.035em] tabular-nums sm:text-[56px]">{pct(score)}</span>
        <span className="max-w-[11rem] text-[15px] leading-[1.45] text-text/60">on {trainingRun.cases} real cases it never saw in training</span>
      </p>
      <div aria-hidden className="relative h-[74px] text-[14px] text-text/60">
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
        <Marker at={big.after.score}>
          <span className="absolute top-0 right-0 whitespace-nowrap">Big model today, {pct(big.after.score)}</span>
          <span className="absolute top-[21px] right-0 h-[32px] w-px bg-text/80" />
        </Marker>
        <Marker at={score} moves>
          <span className="absolute top-1/2 right-0 h-[3px] w-full -translate-y-1/2 bg-linear-to-l from-emerald-300 to-emerald-300/0" />
          <span className="absolute top-1/2 -right-[7px] size-3.5 -translate-y-1/2 rounded-full bg-emerald-300 ring-2 ring-panel" />
          <span className="absolute right-0 bottom-0 whitespace-nowrap text-text">Small model</span>
        </Marker>
      </div>
    </div>
  );
}

function Marker({ at, moves, children }: { at: number; moves?: boolean; children: ReactNode }) {
  return (
    <div
      className={`absolute inset-y-0 left-0 overflow-visible ${moves ? "transition-[width] duration-1000 ease-swap motion-reduce:transition-none" : ""}`}
      style={{ width: `${at * 100}%` }}
    >
      {children}
    </div>
  );
}
