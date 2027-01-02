"use client";

import { useEffect, useRef, useState } from "react";
import { callApp, countText, useApp, type CompareOptions, type Job } from "@/lib/app";
import { cents } from "@/lib/format";
import { BUTTON, Card, QUIET_BUTTON } from "./parts";

const POLL_MS = 2000;
/** min_exam_size in swapdown.toml: with fewer questions there are scores, but no answer. */
const QUESTIONS_FOR_AN_ANSWER = 100;

type CompareModelsProps = { job: Job; onDone: () => void };

/** Asks cheaper models this job's own questions, once someone has read what that sends, to whom and for how much. */
export function CompareModels({ job, onDone }: CompareModelsProps) {
  const [version, setVersion] = useState(0);
  const state = useApp<CompareOptions>(`/jobs/${job.id}/compare`, version);
  const options = state.status === "ready" ? state.data : null;
  const runState = options?.newest_run?.state;
  const wasRunning = useRef(false);

  useEffect(() => {
    if (runState === "running") {
      wasRunning.current = true;
      const timer = setInterval(() => setVersion((current) => current + 1), POLL_MS);
      return () => clearInterval(timer);
    }
    if (runState === "done" && wasRunning.current) {
      wasRunning.current = false;
      onDone();
    }
  }, [runState, onDone]);

  const isTested = job.exam_cases > 0;
  if (!options) return null;
  if (!options.is_open) return isTested ? null : <Closed>Comparing models isn&apos;t available right now.</Closed>;
  if (options.newest_run?.state === "running") return <Running run={options.newest_run} />;
  if (options.usable_calls < options.min_calls) return isTested ? null : <Closed>{tooFew(options)}</Closed>;
  if (options.free_problem) return isTested ? null : <Closed>{`${lastFailure(options)} ${options.free_problem}`.trim()}</Closed>;
  return <Start job={job} options={options} isTested={isTested} onStarted={() => setVersion(version + 1)} />;
}

function Closed({ children }: { children: string }) {
  return <Card title="Compare models" note={children} />;
}

function lastFailure({ newest_run: run }: CompareOptions): string {
  return run?.state === "failed" ? `The last comparison did not finish. ${run.problem}` : "";
}

function tooFew({ usable_calls: usable, min_calls: min }: CompareOptions): string {
  const has = usable === 0 ? "none of its calls fit yet" : `${countText(usable)} of its calls ${usable === 1 ? "fits" : "fit"} so far`;
  return `This takes at least ${min} different calls that hold their instructions, ask one question and use no tools. Of this job, ${has}.`;
}

function Running({ run }: { run: NonNullable<CompareOptions["newest_run"]> }) {
  const isSaving = run.answered === run.questions;
  return (
    <Card title="Comparing models" note="This takes a few minutes. You can leave this page; it goes on without you.">
      <progress aria-label="Questions answered" max={run.questions} value={run.answered} className="block h-1.5 w-full max-w-md appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-text [&::-webkit-progress-bar]:bg-white/10 [&::-webkit-progress-value]:bg-text" />
      <p role="status" className="mt-3 text-[14px] text-text/65 tabular-nums">
        {isSaving ? "Every question is answered. Saving the result…" : `${run.answered} of ${run.questions} questions answered`}
      </p>
    </Card>
  );
}

type StartProps = { job: Job; options: CompareOptions; isTested: boolean; onStarted: () => void };

function Start({ job, options, isTested, onStarted }: StartProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState("");
  const { candidates, questions, grader } = options;

  async function start() {
    setIsStarting(true);
    setProblem("");
    try {
      await callApp(`/jobs/${job.id}/compare`, "POST");
      onStarted();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsStarting(false);
  }

  return (
    <Card title={isTested ? "Compare again, with newer calls" : "Compare models"}>
      <div className="max-w-2xl space-y-3 text-[14px] leading-6 text-pretty text-text/75">
        <p>
          {listText(candidates)} answer {questions} of this job&apos;s own questions. {grader} then marks their answers and today&apos;s, without
          knowing who wrote them.
        </p>
        <p>
          This sends those calls to Google, and to OpenRouter, which passes them only to companies that say they don&apos;t train on them. Names and
          contact details we found were removed when the calls arrived.
        </p>
        {options.is_free && (
          <p>
            Your account gets one comparison free.
            {questions < QUESTIONS_FOR_AN_ANSWER &&
              ` With fewer than ${QUESTIONS_FOR_AN_ANSWER} questions you see scores but no answer, so you may want to wait for more calls.`}
          </p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" className={isTested || !job.label ? QUIET_BUTTON : BUTTON} disabled={isStarting} onClick={start}>
          {isStarting ? "Starting…" : "Compare models"}
        </button>
        <p className="text-[14px] text-text/65">{options.is_free ? "Free. We pay the model fees." : `About ${cents(Math.max(0.01, options.estimate_usd))} in model fees`}</p>
      </div>
      <p role="alert" className="mt-3 text-[14px] leading-6 text-amber-400 empty:hidden">
        {problem || lastFailure(options)}
      </p>
    </Card>
  );
}

const listText = (names: string[]) => new Intl.ListFormat("en-GB").format(names);
