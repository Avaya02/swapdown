"use client";

import { useState } from "react";
import { countText, NOT_MEASURED, pointsText, useApp, type Job, type TrainingRun } from "@/lib/app";
import { pct, shortDate } from "@/lib/format";
import { LearningCurve } from "../results/LearningCurve";
import { Card, Empty, Facts, Loaded, QUIET_BUTTON } from "./parts";
import { Cell, Head, ROW, Table } from "./Table";

/** How the small models for this job were trained, and what they learned from. */
export function Runs({ job, onExamples }: { job: Job; onExamples: () => void }) {
  const state = useApp<TrainingRun[]>(`/jobs/${job.id}/runs`);
  const examples = job.train_examples + job.validation_examples;
  return (
    <div className="space-y-6">
      <Loaded state={state} empty="No model trained yet">
        {(runs) => (runs.length ? <RunPicker runs={runs} /> : <Empty title="No model trained yet" />)}
      </Loaded>
      {examples > 0 && (
        <Card
          title="What it learned from"
          note={`${countText(examples)} checked examples. No test question is among them.`}
          action={
            <button type="button" className={QUIET_BUTTON} onClick={onExamples}>
              See the examples
            </button>
          }
        />
      )}
    </div>
  );
}

function RunPicker({ runs }: { runs: TrainingRun[] }) {
  const [openName, setOpenName] = useState(runs[0].name);
  const open = runs.find((run) => run.name === openName) ?? runs[0];
  return (
    <div className="space-y-6">
      <Card title="Trained models" note="Scores are on the same test, before and after training. Pick one to see its details." flush>
        <Table minWidth="min-w-[44rem]">
          <thead>
            <tr>
              <Head>Model</Head>
              <Head right>Before</Head>
              <Head right>After</Head>
              <Head right>Gain, points</Head>
              <Head right>Training</Head>
              <Head right>Cost</Head>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.name} className={`relative ${ROW} transition-colors ${run === open ? "bg-white/[0.05]" : "hover:bg-white/[0.03]"}`}>
                <Cell>
                  <button type="button" aria-pressed={run === open} onClick={() => setOpenName(run.name)} className="cursor-pointer after:absolute after:inset-0">
                    {run.name}
                  </button>
                </Cell>
                <Cell right className="text-text/60">
                  {run.before ? pct(run.before.score) : NOT_MEASURED}
                </Cell>
                <Cell right className="font-medium">
                  {run.after ? pct(run.after.score) : NOT_MEASURED}
                </Cell>
                <Cell right>{run.before && run.after ? pointsText(run.after.score - run.before.score) : NOT_MEASURED}</Cell>
                <Cell right>{run.minutes.toFixed(1)} min</Cell>
                <Cell right>${run.cost_usd.toFixed(2)}</Cell>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <RunDetail key={open.name} run={open} />
    </div>
  );
}

function losses(run: TrainingRun, name: "loss" | "eval_loss"): number[][] {
  return run.points.filter((point) => name in point).map((point) => [point.step, point[name]]);
}

function RunDetail({ run }: { run: TrainingRun }) {
  const training = losses(run, "loss");
  return (
    <>
      <Card title={`How ${run.name} learned`} note="Its error during training; lower is better. If the blue line rose while the other fell, the model would be memorising.">
        {training.length ? (
          <LearningCurve training={training} validation={losses(run, "eval_loss")} epochs={Number(run.settings.epochs)} />
        ) : (
          <Empty title="This run saved no error" />
        )}
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid min-w-0 gap-6">
        {run.before && run.after && (
          <Card title="Before and after">
            <Facts rows={Object.entries(run.after.measures).map(([name, now]) => [name, changeText(run.before!.measures[name], now)])} />
          </Card>
        )}
        <Card title="Time and cost">
          <Facts
            rows={[
              ["Trained on", shortDate(run.created_at)],
              ["Training", `${run.minutes.toFixed(1)} min, $${run.cost_usd.toFixed(2)}`],
              ["With both tests", sessionText(run)],
              ["To learn from", countText(run.train_examples)],
              ["Kept aside", countText(run.validation_examples)],
            ]}
          />
        </Card>
        </div>
        <Card title="Settings">
          <Facts rows={Object.entries(run.settings).map(([name, value]) => [settingName(name), String(value)])} />
        </Card>
      </div>
    </>
  );
}

const SETTING_NAMES: Record<string, string> = {
  max_seq_length: "Longest text, in tokens",
  epochs: "Times it saw every example",
  lora_rank: "LoRA rank",
  output_dir: "Saved in",
  gguf_quantization: "GGUF quantization",
  gpu_usd_per_hour: "GPU price per hour, USD",
};

function settingName(name: string): string {
  const words = name.replaceAll("_", " ");
  return SETTING_NAMES[name] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

const changeText = (before: number | undefined, after: number) => `${before === undefined ? NOT_MEASURED : pct(before)} → ${pct(after)}`;

function sessionText(run: TrainingRun): string {
  if (run.session_minutes === null || run.session_cost_usd === null) return NOT_MEASURED;
  return `${run.session_minutes.toFixed(1)} min, $${run.session_cost_usd.toFixed(2)}`;
}
