import type { Comparison } from "@/lib/app";
import { Card } from "./parts";

export const HEADLINES: Record<Comparison["verdict"]["choice"], string> = {
  "switch now": "Switch now",
  "train one": "Train one",
  stay: "Stay",
  "not enough evidence": "No verdict yet",
};

/** The answer for this job, the rule behind it, and what it can't prove. */
export function VerdictCard({ comparison }: { comparison: Comparison }) {
  const { verdict, limits, max_score_drop: maxDrop } = comparison;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card title="Verdict">
        <p className="text-[34px] leading-10 font-medium tracking-[-0.025em]">{HEADLINES[verdict.choice]}</p>
        <p className="mt-3 text-[15px] leading-6 text-pretty">{verdict.reason}</p>
        <p className="mt-5 border-t border-white/10 pt-4 text-[13px] leading-5 text-pretty text-text/60">
          The rule: a cheaper model can take over if, even at the bad end of its likely range, it trails today&apos;s model by at most{" "}
          {(maxDrop * 100).toFixed(0)} points. If none can, train one. If that falls short too, stay.
        </p>
        <p className="mt-3 text-[13px] leading-5 text-pretty text-text/60">
          Training still makes sense when the data can&apos;t go to an outside provider, or when you want a model nobody can change or withdraw.
        </p>
      </Card>
      <Card title="What this can't prove">
        <ul className="divide-y divide-white/[0.07] text-[13px] leading-5 text-pretty text-text/75">
          {limits.map((limit) => (
            <li key={limit} className="py-2 first:pt-0 last:pb-0">
              {limit}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
