"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { countText, useApp, type CallPage, type Comparison, type Job } from "@/lib/app";
import { pct } from "@/lib/format";
import { CallTable } from "./CallTable";
import { BUTTON, Card, Loaded, PageTitle } from "./parts";
import { ScoreBars } from "./ScoreBars";
import { useJob } from "./Shell";
import { HEADLINES } from "./VerdictCard";

export function Overview() {
  const job = useJob();
  const calls = useApp<CallPage>("/calls");
  return (
    <>
      <PageTitle title={job?.name ?? "Overview"}>
        {job ? job.description : "Send Swapdown copies of your model calls, and it shows which job a smaller model could take over."}
      </PageTitle>
      {job ? <JobSummary job={job} /> : <FirstSteps />}
      <Loaded state={calls} empty="No calls yet">
        {(page) =>
          page.calls.length > 0 && (
            <Card title="Newest calls" action={<MoreLink href="/app/calls">All {countText(page.total)}</MoreLink>} flush className="mt-6">
              <CallTable calls={page.calls.slice(0, 6)} />
            </Card>
          )
        }
      </Loaded>
    </>
  );
}

function JobSummary({ job }: { job: Job }) {
  const state = useApp<Comparison>(job.exam_cases ? `/jobs/${job.id}/comparison` : null);
  const counts: [string, number, string][] = [
    ["Calls", job.calls, "/app/calls"],
    ["Training examples", job.train_examples + job.validation_examples, "/app/training-data"],
    ["Models trained", job.training_runs, "/app/training"],
    ["Exam questions", job.exam_cases, "/app/compare"],
  ];
  return (
    <>
      <ul className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 lg:grid-cols-4">
        {counts.map(([name, count, href]) => (
          <li key={name} className="bg-panel">
            <Link href={href} className="block px-5 py-4 transition-colors hover:bg-white/[0.03]">
              <span className="block text-[13px] text-text/60">{name}</span>
              <span className="mt-1 block text-[24px] leading-8 font-medium tracking-[-0.015em] tabular-nums">{countText(count)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {job.exam_cases > 0 && (
        <Loaded state={state} empty="No exam yet">
          {(comparison) => (
            <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
              <Card title="Verdict" action={<MoreLink href="/app/compare">See why</MoreLink>}>
                <p className="text-[28px] leading-9 font-medium tracking-[-0.02em]">{HEADLINES[comparison.verdict.choice]}</p>
                <p className="mt-2 text-[14px] leading-6 text-pretty text-text/75">{comparison.verdict.reason}</p>
                <ModelFacts comparison={comparison} />
                <p className="mt-5 text-[13px] leading-5 text-pretty text-text/60">
                  This rests on one exam, and it has {comparison.limits.length} known limits.
                </p>
              </Card>
              <Card title="Scores on the same exam" note={`${comparison.cases} questions no model was trained on.`}>
                <ScoreBars results={comparison.results} />
              </Card>
            </div>
          )}
        </Loaded>
      )}
    </>
  );
}

/** The suggested model beside the one in use today. */
function ModelFacts({ comparison }: { comparison: Comparison }) {
  const today = comparison.results.find((row) => row.kind === "current");
  const pick = comparison.results.find((row) => row.label === comparison.verdict.label);
  if (!today || !pick || pick === today) return null;
  const rows: [string, string, string][] = [
    ["Score", pct(pick.score), pct(today.score)],
    ["List price in, per 1M tokens", priceText(pick.input_usd_per_million), priceText(today.input_usd_per_million)],
    ["List price out, per 1M tokens", priceText(pick.output_usd_per_million), priceText(today.output_usd_per_million)],
  ];
  return (
    <table className="mt-5 w-full text-right text-[14px] tabular-nums">
      <thead className="text-[13px] text-text/60">
        <tr>
          <td />
          <th scope="col" className="pb-2 pl-3 font-normal">
            {pick.label}
          </th>
          <th scope="col" className="pb-2 pl-3 font-normal">
            {today.label}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, picked, current]) => (
          <tr key={name} className="border-t border-white/[0.07]">
            <th scope="row" className="py-2.5 text-left font-normal text-text/60">
              {name}
            </th>
            <td className="pl-3">{picked}</td>
            <td className="pl-3 text-text/60">{current}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const priceText = (usd: number | null) => (usd === null ? "no price" : `$${usd.toFixed(2)}`);

function FirstSteps() {
  const steps = [
    ["Make a key", "It lets your app send copies here, and nothing else."],
    ["Send a copy of each call", "Your app keeps calling its model as before."],
    ["See what could move", "Calls with the same step name are grouped into one job."],
  ];
  return (
    <Card title="Three steps to start">
      <ol className="divide-y divide-white/[0.07]">
        {steps.map(([title, text], index) => (
          <li key={title} className="flex gap-4 py-3.5 text-[14px] leading-6 first:pt-0">
            <span className="w-4 shrink-0 text-text/50 tabular-nums">{index + 1}</span>
            <span>
              <span className="block font-medium">{title}</span>
              <span className="text-text/60">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link href="/app/connect" className={`mt-4 ${BUTTON}`}>
        Make a key
      </Link>
    </Card>
  );
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-[13px] text-text/65 transition-colors hover:text-text">
      {children}
      <ArrowRight aria-hidden className="size-3.5" />
    </Link>
  );
}
