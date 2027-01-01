"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { countText, useApp, type Comparison, type Job, type LabelOptions } from "@/lib/app";
import { answerFor } from "@/lib/answer";
import { pct } from "@/lib/format";
import { labelText, statusText } from "@/lib/label";
import { JobPage } from "./JobPage";
import { BUTTON, Card, Empty, Loaded, PageTitle } from "./parts";

/** The work found in the traces: one row per job, each with its answer. */
export function Jobs() {
  const openId = useSearchParams().get("open");
  // Counts the changes made here, so the list is loaded again after each one.
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);
  const state = useApp<Job[]>("/jobs", version);
  const options = useApp<LabelOptions>("/label-options");
  return (
    <Loaded state={options} empty="No jobs yet">
      {(labelOptions) => (
        <Loaded state={state} empty="No jobs yet">
          {(jobs) => {
            const job = jobs.find((item) => item.id === openId);
            if (!job) return <JobList jobs={jobs} options={labelOptions} />;
            return <JobPage key={job.id} job={job} options={labelOptions} version={version} onChanged={reload} />;
          }}
        </Loaded>
      )}
    </Loaded>
  );
}

function JobList({ jobs, options }: { jobs: Job[]; options: LabelOptions }) {
  return (
    <>
      <PageTitle title="Jobs">The work your app gives to a model again and again, and whether a cheaper model could do it.</PageTitle>
      {jobs.length ? (
        <Card title={`${countText(jobs.length)} ${jobs.length === 1 ? "job" : "jobs"}`} flush>
          <ul>
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} options={options} />
            ))}
          </ul>
        </Card>
      ) : (
        <Empty title="No jobs yet">
          <p>Traces that share a step name become a job, such as &quot;Sort tickets&quot;.</p>
          <Link href="/app/connect" className={`mt-5 ${BUTTON}`}>
            Connect your app
          </Link>
        </Empty>
      )}
    </>
  );
}

function JobRow({ job, options }: { job: Job; options: LabelOptions }) {
  const state = useApp<Comparison>(job.exam_cases ? `/jobs/${job.id}/comparison` : null);
  const answer = state.status === "ready" ? answerFor(state.data) : null;
  const untested = job.label ? `${labelText(job.label)}. ${job.label.reason}` : statusText(job, options);
  const isWaiting = job.exam_cases > 0 && state.status === "loading";
  return (
    <li className="relative flex items-center gap-6 border-t border-white/[0.07] px-5 py-4 transition-colors first:border-t-0 hover:bg-white/[0.03]">
      <div className="min-w-0 flex-1">
        <Link href={`/app/jobs?open=${job.id}`} className="text-[15px] font-medium after:absolute after:inset-0">
          {job.name}
        </Link>
        <p className="mt-0.5 line-clamp-2 text-[14px] leading-6 text-pretty text-text/65">{isWaiting ? "…" : (answer?.headline ?? untested)}</p>
      </div>
      {answer?.today && answer.pick && (
        <dl className="hidden gap-8 text-right text-[14px] tabular-nums md:flex">
          {[answer.today, answer.pick].map((row) => (
            <div key={row.label}>
              <dt className="text-[13px] text-text/60">{row.label}</dt>
              <dd className="mt-0.5">{pct(row.score)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="hidden w-24 text-right text-[14px] text-text/60 tabular-nums sm:block">
        {countText(job.calls)} {job.calls === 1 ? "call" : "calls"}
      </p>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-text/40" />
    </li>
  );
}
