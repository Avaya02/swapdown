"use client";

import { useState, type FormEvent } from "react";
import { callApp, type Comparison, type Job, type ResultRow } from "@/lib/app";
import { bill } from "@/lib/format";
import { Card, FIELD, QUIET_BUTTON } from "./parts";

type MonthlyCostProps = { job: Job; comparison: Comparison; today: ResultRow; pick: ResultRow | undefined; onSaved: () => void };

/** What the job costs a month three ways: today's model, the cheaper one, and a GPU for a model of your own. */
export function MonthlyCost({ job, comparison, today, pick, onSaved }: MonthlyCostProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const { calls_per_month: calls, gpu_usd_per_month: gpu } = comparison;
  const monthly = (row: ResultRow) => (calls === null || row.cost_per_thousand === null ? null : (row.cost_per_thousand * calls) / 1000);
  const rows: [string, string, number | null][] = [["Today", today.label, monthly(today)]];
  if (pick?.kind === "ready_made") rows.push(["Cheaper model", pick.label, monthly(pick)]);
  rows.push(["Your own GPU", "For a model trained on this job", gpu]);
  const breakEven = today.cost_per_thousand ? Math.ceil((gpu / today.cost_per_thousand) * 1000) : null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = Number(new FormData(event.currentTarget).get("calls"));
    setIsSaving(true);
    setProblem("");
    try {
      await callApp(`/jobs/${job.id}/volume`, "POST", { calls_per_month: typed });
      onSaved();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsSaving(false);
  }

  return (
    <Card title="What it costs a month" note="Say how often this job runs. You may send us only some of its calls, so we can't count them.">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <label className="text-[13px] text-text/60">
          Calls a month
          <input name="calls" type="number" required min={1} max={1_000_000_000} step={1} defaultValue={calls ?? ""} placeholder="100000" className={`mt-1.5 block w-44 tabular-nums ${FIELD}`} />
        </label>
        <button type="submit" className={QUIET_BUTTON} disabled={isSaving}>
          {isSaving ? "Saving…" : "Save"}
        </button>
      </form>
      <p role="alert" className="mt-3 text-[14px] text-amber-400 empty:hidden">
        {problem}
      </p>
      <dl className="mt-6 max-w-2xl divide-y divide-white/[0.07]">
        {rows.map(([name, note, usd]) => (
          <div key={name} className="flex items-center justify-between gap-6 py-3">
            <dt className="text-[14px] leading-5">
              {name}
              <span className="block text-[13px] text-text/60">{note}</span>
            </dt>
            <dd className={usd === null ? "text-[13px] text-text/60" : "text-[17px] font-medium tabular-nums"}>{usd === null ? unknownText(calls) : bill(usd)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-2xl text-[13px] leading-5 text-pretty text-text/60">
        The GPU is a rented one that is always on, so it costs the same however busy it is.
        {breakEven && ` Here it pays off above about ${roundText(breakEven)} calls a month, if one GPU can handle that many, which we have not measured.`}
      </p>
    </Card>
  );
}

const unknownText = (calls: number | null) => (calls === null ? "Needs your calls a month" : "Not measured");

/** "1.4 million": two digits are as exact as this estimate is. */
function roundText(count: number): string {
  return new Intl.NumberFormat("en-GB", { notation: "compact", compactDisplay: "long", maximumSignificantDigits: 2 }).format(count);
}
