"use client";

import { useState } from "react";
import { callApp, countText, type Job, type JobLabel, type LabelOptions } from "@/lib/app";
import { labelText, statusText } from "@/lib/label";
import { BUTTON, Empty, QUIET_BUTTON } from "./parts";

type UntestedJobProps = { job: Job; options: LabelOptions; onChecked: () => void };

/** A job no cheaper model was compared on: whether that is worth doing, once someone lets a model read a few calls. */
export function UntestedJob({ job, options, onChecked }: UntestedJobProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [problem, setProblem] = useState("");

  async function check() {
    setIsChecking(true);
    setProblem("");
    try {
      await callApp(`/jobs/${job.id}/label`, "POST");
      onChecked();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsChecking(false);
  }

  const canCheck = options.reader !== null && job.calls >= options.min_calls;
  const ask = canCheck && (
    <>
      <p className="text-[14px] leading-6 text-pretty text-text/65">
        {!job.label && "Find out whether a cheaper model is worth testing here. "}
        A check sends the job&apos;s instructions and up to {options.samples} of its calls to {options.reader}. Names and contact details we found were
        removed when the calls arrived.
      </p>
      <button type="button" className={`mt-4 ${job.label ? QUIET_BUTTON : BUTTON}`} disabled={isChecking} onClick={check}>
        {isChecking ? "Reading the calls…" : job.label ? "Check again" : "Check this job"}
      </button>
      <p role="alert" className="mt-3 text-[14px] leading-6 text-amber-400 empty:hidden">
        {problem}
      </p>
    </>
  );

  if (job.label) {
    return (
      <section className="rounded-xl border border-white/10 bg-panel p-6 sm:p-8">
        <LabelDetails label={job.label} />
        {ask && <div className="mt-7 max-w-2xl border-t border-white/10 pt-5">{ask}</div>}
      </section>
    );
  }
  return (
    <Empty title={statusText(job, options)}>
      {ask || (
        <p>
          {job.calls < options.min_calls
            ? `This job has ${countText(job.calls)} of the ${options.min_calls} calls it takes to say anything about it.`
            : "No cheaper model has been compared on this job. We run each comparison with you for now."}
        </p>
      )}
    </Empty>
  );
}

function LabelDetails({ label }: { label: JobLabel }) {
  const rows: [string, string][] = [["What it does", label.what_it_does]];
  if (label.how_to_check) rows.push(["How to test it", label.how_to_check]);
  rows.push(["Read by", `${label.read_by}, from ${label.calls_read} calls`]);
  return (
    <>
      <h2 className="text-[28px] leading-9 font-medium tracking-[-0.02em]">{labelText(label)}</h2>
      <p className="mt-3 max-w-2xl text-[15px] leading-6 text-pretty text-text/75">{label.reason}</p>
      <dl className="mt-6 grid max-w-2xl gap-x-8 gap-y-4 text-[14px] leading-6 sm:grid-cols-[7rem_1fr]">
        {rows.map(([name, value]) => (
          <div key={name} className="sm:contents">
            <dt className="text-text/60">{name}</dt>
            <dd className="text-pretty">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 max-w-2xl text-[14px] leading-6 text-pretty text-text/65">
        This is a guess from a few calls, and it can be wrong. Only a test on your own calls shows whether a cheaper model is good enough. We run
        each test with you for now.
      </p>
    </>
  );
}
