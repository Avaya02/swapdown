"use client";

import { useState } from "react";
import { pct } from "@/lib/format";
import { countText, NOT_MEASURED, useApp, type TrainingRun } from "@/lib/app";
import { shortDate } from "@/lib/format";
import { LearningCurve } from "../results/LearningCurve";
import { Empty, Facts, Section } from "../results/parts";
import { Loaded, PageTitle } from "./parts";
import { useJob } from "./Shell";

export function Runs() {
  const job = useJob();
  const state = useApp<TrainingRun[]>(job && `/jobs/${job.id}/runs`);
  return (
    <>
      <PageTitle title="Training">
        Each small model trained for this job: how much it improved, how it learned, and what that cost.
      </PageTitle>
      {!job && <Empty>No training runs yet.</Empty>}
      {job && (
        <Loaded state={state} empty="No training runs yet.">
          {(runs) => (runs.length ? <RunPicker runs={runs} /> : <Empty>No training runs for this job yet.</Empty>)}
        </Loaded>
      )}
    </>
  );
}

function RunPicker({ runs }: { runs: TrainingRun[] }) {
  const [openName, setOpenName] = useState(runs[0].name);
  const open = runs.find((run) => run.name === openName) ?? runs[0];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {runs.map((run) => (
          <button
            key={run.name}
            type="button"
            aria-pressed={run === open}
            onClick={() => setOpenName(run.name)}
            className={`rounded-2xl border px-5 py-4 text-left transition-colors ${
              run === open ? "border-white/40 bg-white/[0.05]" : "border-white/10 hover:border-white/25"
            }`}
          >
            <span className="block text-[15px]">{run.name}</span>
            <span className="mt-2 block text-[26px] leading-none font-medium tracking-tight tabular-nums">
              {run.before && <span className="text-text/50">{pct(run.before.score)} → </span>}
              {run.after ? pct(run.after.score) : "No exam yet"}
            </span>
            <span className="mt-3 block text-[13px] text-text/60 tabular-nums">
              {run.minutes.toFixed(1)} min of training, ${run.cost_usd.toFixed(2)}
            </span>
          </button>
        ))}
      </div>
      <RunDetail key={open.name} run={open} />
    </>
  );
}

function losses(run: TrainingRun, name: "loss" | "eval_loss"): number[][] {
  return run.points.filter((point) => name in point).map((point) => [point.step, point[name]]);
}

function RunDetail({ run }: { run: TrainingRun }) {
  const training = losses(run, "loss");
  return (
    <div className="mt-12">
      <Section title={`How ${run.name} learned`} note="Its error during training; lower is better. If the blue line rose while the other fell, the model would be memorising.">
        {training.length ? (
          <LearningCurve training={training} validation={losses(run, "eval_loss")} epochs={Number(run.settings.epochs)} />
        ) : (
          <Empty>This run saved no loss.</Empty>
        )}
      </Section>
      {run.before && run.after && (
        <Section title="Before and after" note="The same model on the same exam. None of its questions were trained on.">
          <BeforeAfter before={run.before.measures} after={run.after.measures} scores={[run.before.score, run.after.score]} />
        </Section>
      )}
      <Section title="Time and cost">
        <Facts
          rows={[
            ["Training", `${run.minutes.toFixed(1)} minutes, $${run.cost_usd.toFixed(2)}`],
            ["Whole GPU session", sessionText(run)],
            ["Examples", `${countText(run.train_examples)} to learn from, ${countText(run.validation_examples)} kept aside`],
            ["Trained on", shortDate(run.created_at)],
          ]}
        />
      </Section>
      <Section title="Settings">
        <Facts rows={Object.entries(run.settings).map(([name, value]) => [name.replaceAll("_", " "), String(value)])} />
      </Section>
    </div>
  );
}

function sessionText(run: TrainingRun): string {
  if (run.session_minutes === null || run.session_cost_usd === null) return NOT_MEASURED;
  return `${run.session_minutes.toFixed(1)} minutes, $${run.session_cost_usd.toFixed(2)}, with the exam taken before and after`;
}

type BeforeAfterProps = { before: Record<string, number>; after: Record<string, number>; scores: [number, number] };

function BeforeAfter({ before, after, scores }: BeforeAfterProps) {
  const rows: [string, number | undefined, number][] = [
    ["Score", ...scores],
    ...Object.entries(after).map(([name, value]): [string, number | undefined, number] => [name, before[name], value]),
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full max-w-2xl text-left text-[15px] tabular-nums">
        <thead className="text-[14px] text-text/60">
          <tr className="border-b border-white/10">
            <th className="py-3 pr-4 font-normal">Measure</th>
            <th className="py-3 pl-4 text-right font-normal">Before</th>
            <th className="py-3 pl-4 text-right font-normal">After</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, old, now]) => (
            <tr key={name} className="border-b border-white/10">
              <th scope="row" className="py-3 pr-4 font-normal">{name}</th>
              <td className="py-3 pl-4 text-right text-text/60">{old === undefined ? NOT_MEASURED : pct(old)}</td>
              <td className="py-3 pl-4 text-right">{pct(now)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
