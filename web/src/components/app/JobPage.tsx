"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { countText, useApp, type Comparison, type Job, type LabelOptions } from "@/lib/app";
import { JobAnswer } from "./JobAnswer";
import { BackLink, Loaded, PageTitle, Tabs } from "./parts";
import { Runs } from "./Runs";
import { SideBySide } from "./SideBySide";
import { HowTested } from "./HowTested";
import { TrainingData } from "./TrainingData";
import { UntestedJob } from "./UntestedJob";

export type JobView = "answer" | "sides" | "test" | "training" | "examples";

const VIEWS: { id: JobView; name: string }[] = [
  { id: "answer", name: "Answer" },
  { id: "sides", name: "Side by side" },
  { id: "test", name: "How we tested" },
  { id: "training", name: "Training" },
];

// version goes up when something about the job changed, so its comparison is loaded again.
type JobPageProps = { job: Job; options: LabelOptions; version: number; onChanged: () => void };

/** One job: the answer first, then the proof behind it for whoever wants it. */
export function JobPage({ job, options, version, onChanged }: JobPageProps) {
  const router = useRouter();
  const wanted = useSearchParams().get("view");
  const comparison = useApp<Comparison>(job.exam_cases ? `/jobs/${job.id}/comparison` : null, version);
  const address = (view: JobView) => `/app/jobs?open=${job.id}&view=${view}`;
  const open = (view: JobView) => router.push(address(view));
  const isTrained = job.training_runs > 0 || job.train_examples > 0;
  const tabs = VIEWS.filter(({ id }) => (id === "training" ? isTrained : id === "answer" || job.exam_cases > 0));

  if (wanted === "examples") {
    return (
      <>
        <BackLink href={address("training")}>Training</BackLink>
        <PageTitle title="Training examples">Each one is what the model reads, and the answer it should give.</PageTitle>
        <TrainingData job={job} address={address("examples")} />
      </>
    );
  }
  const view = tabs.find(({ id }) => id === wanted)?.id ?? "answer";
  return (
    <>
      <BackLink href="/app/jobs">All jobs</BackLink>
      <PageTitle
        title={job.name}
        action={
          <Link href={`/app?job=${job.id}`} className="inline-flex items-center gap-1.5 text-[14px] text-text/65 transition-colors hover:text-text">
            {countText(job.calls)} {job.calls === 1 ? "call" : "calls"}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        }
      >
        {job.description}
      </PageTitle>
      {tabs.length > 1 && (
        <div className="mb-6">
          <Tabs name="View" tabs={tabs} open={view} onOpen={open} />
        </div>
      )}
      {view === "training" ? (
        <Runs job={job} onExamples={() => open("examples")} />
      ) : job.exam_cases ? (
        <Loaded state={comparison} empty="Not tested yet">
          {(data) => {
            if (view === "sides") return <SideBySide comparison={data} />;
            if (view === "test") return <HowTested comparison={data} />;
            return <JobAnswer job={job} comparison={data} onView={open} onChanged={onChanged} />;
          }}
        </Loaded>
      ) : (
        <UntestedJob job={job} options={options} onChanged={onChanged} />
      )}
    </>
  );
}
