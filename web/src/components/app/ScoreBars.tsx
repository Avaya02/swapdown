import { pct } from "@/lib/format";
import type { ResultRow } from "@/lib/app";

const KINDS: Record<ResultRow["kind"], string> = { current: "In use today", ready_made: "Ready made", trained: "Trained here" };

/** Every model's score as a bar, the best first. The model in use today is the light one. */
export function ScoreBars({ results }: { results: ResultRow[] }) {
  const rows = results.toSorted((one, other) => other.score - one.score);
  return (
    <ul className="space-y-3.5">
      {rows.map((row) => (
        <li key={row.label}>
          <p className="flex justify-between gap-4 text-[14px]">
            <span className="min-w-0 truncate">
              {row.label}
              <span className="ml-2 text-[13px] text-text/55">{KINDS[row.kind]}</span>
            </span>
            <span className="tabular-nums">{pct(row.score)}</span>
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div className={`h-full rounded-full ${row.kind === "current" ? "bg-text" : "bg-accent"}`} style={{ width: pct(row.score) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
