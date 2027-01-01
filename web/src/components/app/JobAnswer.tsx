import { answerFor, costPerThousandText } from "@/lib/answer";
import type { Comparison, Job, ResultRow } from "@/lib/app";
import { pct, shortDate } from "@/lib/format";
import { CompareModels } from "./CompareModels";
import type { JobView } from "./JobPage";
import { MonthlyCost } from "./MonthlyCost";
import { BUTTON, QUIET_BUTTON } from "./parts";

type JobAnswerProps = { job: Job; comparison: Comparison; onView: (view: JobView) => void; onChanged: () => void };

/** What to do about this job, then what each choice costs a month. */
export function JobAnswer({ job, comparison, onView, onChanged }: JobAnswerProps) {
  const { today, pick } = answerFor(comparison);
  return (
    <div className="space-y-6">
      <Suggestion comparison={comparison} onView={onView} />
      {today && <MonthlyCost job={job} comparison={comparison} today={today} pick={pick} onSaved={onChanged} />}
      <CompareModels job={job} onDone={onChanged} />
    </div>
  );
}

/** The answer in one sentence, with the two models beside each other. */
function Suggestion({ comparison, onView }: Pick<JobAnswerProps, "comparison" | "onView">) {
  const { headline, today, pick } = answerFor(comparison);
  const isSwitch = comparison.verdict.choice === "switch now";
  const trained = comparison.results.filter((row) => row.kind === "trained").toSorted((one, other) => other.score - one.score)[0];
  return (
    <section className="rounded-xl border border-white/10 bg-panel p-6 sm:p-8">
      <h2 className="max-w-2xl text-[28px] leading-9 font-medium tracking-[-0.02em] text-balance">{headline}</h2>
      <p className="mt-3 max-w-2xl text-[15px] leading-6 text-pretty text-text/75">
        {isSwitch && today && pick ? switchText(comparison, today, pick) : comparison.verdict.reason}
      </p>
      {today && pick && <TwoModels comparison={comparison} today={today} pick={pick} pickedAs={isSwitch ? "Suggested" : "Best one tried"} />}
      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" className={BUTTON} onClick={() => onView("sides")}>
          See the answers side by side
        </button>
        <button type="button" className={QUIET_BUTTON} onClick={() => onView("test")}>
          How we tested, and {comparison.limits.length} limits
        </button>
      </div>
      {isSwitch && trained && trained !== pick && (
        <p className="mt-7 max-w-2xl border-t border-white/10 pt-5 text-[14px] leading-6 text-pretty text-text/65">
          Can&apos;t send this data to an outside provider? A small model trained for this job, which you can run yourself, scored{" "}
          {pct(trained.score)}.{" "}
          <button type="button" className="cursor-pointer text-text underline underline-offset-4" onClick={() => onView("training")}>
            See its training
          </button>
        </p>
      )}
    </section>
  );
}

function switchText({ cases }: Comparison, today: ResultRow, pick: ResultRow): string {
  const worst = Math.max(0, -(pick.gap_low ?? 0)) * 100;
  const hasCosts = today.cost_per_thousand !== null && pick.cost_per_thousand !== null;
  const price = hasCosts ? `1,000 calls cost ${costPerThousandText(pick)}, against ${costPerThousandText(today)} today. ` : "";
  const risk = worst ? `At worst it could be ${worst.toFixed(1)} points behind.` : "";
  return `It keeps up with ${today.label} on the same ${cases} questions. ${price}${risk}`;
}

type TwoModelsProps = { comparison: Comparison; today: ResultRow; pick: ResultRow; pickedAs: string };

function TwoModels({ comparison, today, pick, pickedAs }: TwoModelsProps) {
  const rows: [string, string, string][] = [
    ["Score", pct(today.score), pct(pick.score)],
    ["Cost of 1,000 calls", costPerThousandText(today), costPerThousandText(pick)],
  ];
  return (
    <div className="mt-7 max-w-3xl">
      <table className="w-full text-right text-[15px] tabular-nums">
        <thead>
          <tr className="align-bottom">
            <td />
            <ModelHead role="Today" label={today.label} />
            <ModelHead role={pickedAs} label={pick.label} />
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, now, picked]) => (
            <tr key={name} className="border-t border-white/[0.07]">
              <th scope="row" className="py-3 text-left text-[14px] leading-5 font-normal text-text/60">
                {name}
              </th>
              <td className="pl-4 text-text/75">{now}</td>
              <td className="pl-4 font-medium">{picked}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[13px] leading-5 text-pretty text-text/60">
        {today.cost_is_estimated ? `What ${today.label} costs is worked out from its list price. ` : ""}
        These are prices of {shortDate(comparison.locked_at)}. They change often, so check them before you switch. The real saving also depends on how
        many calls each model needs.
      </p>
    </div>
  );
}

function ModelHead({ role, label }: { role: string; label: string }) {
  return (
    <th scope="col" className="pb-3 pl-4 font-normal">
      <span className="block text-[13px] text-text/60">{role}</span>
      <span className="mt-0.5 block text-[14px] leading-5">{label}</span>
    </th>
  );
}
