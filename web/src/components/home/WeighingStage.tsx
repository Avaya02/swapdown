import type { ReactNode } from "react";
import { Weighing } from "./Weighing";
import { WEIGHING } from "./weighingScene";

const LABEL =
  "Small robots step onto a pair of scales, one by one, opposite a big robot. One is too light and goes back. The next one balances the scales and takes its work to the app.";

/** The moving scale on its floor, with names under it. `className` sets `--at`, where the scale's post stands. */
export function WeighingStage({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`overflow-hidden ${className}`}>
      <Weighing label={LABEL} />
      <div aria-hidden className="relative h-11 border-t-[length:var(--u)] border-line bg-deep text-[14px] text-text/75">
        {children}
      </div>
    </div>
  );
}

/** A name under something in the picture. `at` is its column there. */
export function Caption({ at, className, children }: { at: number; className: string; children: string }) {
  return (
    <span
      className={`absolute top-3 whitespace-nowrap ${className}`}
      style={{ left: `calc(var(--at) + ${at - WEIGHING.post} * var(--u))` }}
    >
      {children}
    </span>
  );
}
