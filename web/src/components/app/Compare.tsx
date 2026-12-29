"use client";

import { shortDate } from "@/lib/console";
import { useApp, type Comparison } from "@/lib/app";
import { Empty, Section } from "../console/parts";
import { ExamAnswers } from "./ExamAnswers";
import { GapChart } from "./GapChart";
import { Loaded, PageTitle } from "./parts";
import { ResultTable } from "./ResultTable";
import { useJob } from "./Shell";

const HEADLINES: Record<Comparison["verdict"]["choice"], string> = {
  "switch now": "Switch now",
  "train one": "Train one",
  stay: "Stay",
  "not enough evidence": "No verdict yet",
};

export function Compare() {
  const job = useJob();
  const state = useApp<Comparison>(job && `/jobs/${job.id}/comparison`);
  const nothing = "No exam for this job yet, so there is nothing to compare.";
  return (
    <>
      <PageTitle title="Compare">
        {job ? `${job.name}. ${job.description}` : "Every model on the same exam, and which one should do the job."}
      </PageTitle>
      {!job && <Empty>{nothing}</Empty>}
      {job && (
        <Loaded state={state} empty={nothing}>
          {(comparison) => <Results comparison={comparison} />}
        </Loaded>
      )}
    </>
  );
}

function Results({ comparison }: { comparison: Comparison }) {
  const { verdict, results, max_score_drop: maxDrop } = comparison;
  const allowed = (maxDrop * 100).toFixed(0);
  return (
    <>
      <section className="rounded-2xl border border-white/10 bg-panel p-6 sm:p-8">
        <h2 className="text-[40px] leading-none font-medium tracking-[-0.03em] sm:text-[52px]">{HEADLINES[verdict.choice]}</h2>
        <p className="mt-5 max-w-2xl text-[17px] leading-7 text-pretty">{verdict.reason}</p>
        <p className="mt-4 max-w-2xl text-[14px] leading-6 text-pretty text-text/60">
          The rule: a cheaper model can take over if, even at the bad end of its likely range, it trails today&apos;s model by
          at most {allowed} points. If none can, train one. If that falls short too, stay.
        </p>
      </section>

      <Section title="What this can't prove">
        <ul className="max-w-2xl list-disc space-y-2 pl-5 text-[15px] leading-6 text-pretty text-text/75">
          {comparison.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </Section>

      <Section
        title="How far from today's model"
        note={`In points of score. The dot is what we measured, and the line is where the true gap likely lies. A model is close enough when its whole line is right of -${allowed}.`}
      >
        <GapChart results={results} maxDrop={maxDrop} />
      </Section>

      <Section title="Every model on the same exam" note={`${comparison.cases} cases, locked on ${shortDate(comparison.locked_at)}. ${comparison.description}`}>
        <ResultTable results={results} />
      </Section>

      <Section title="When training still makes sense">
        <p className="max-w-2xl text-[15px] leading-6 text-pretty text-text/75">
          Even if a ready-made model keeps up, train your own when the data can&apos;t go to an outside provider, or when you
          want a model nobody can change or withdraw.
        </p>
      </Section>

      <Section title="Read the answers" note="Every question on the exam, its answer key, and what each model said.">
        <ExamAnswers examId={comparison.exam_id} />
      </Section>
    </>
  );
}
