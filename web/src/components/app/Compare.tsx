"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useApp, type Comparison } from "@/lib/app";
import { shortDate } from "@/lib/format";
import { ExamAnswers, OpenCase } from "./ExamAnswers";
import { GapChart } from "./GapChart";
import { Card, Empty, Loaded, PageTitle, Tabs } from "./parts";
import { ResultTable } from "./ResultTable";
import { useJob } from "./Shell";
import { VerdictCard } from "./VerdictCard";

type View = "result" | "answers";

const TABS: { id: View; name: string }[] = [
  { id: "result", name: "Result" },
  { id: "answers", name: "Exam answers" },
];

export function Compare() {
  const job = useJob();
  const state = useApp<Comparison>(job && `/jobs/${job.id}/comparison`);
  const openId = useSearchParams().get("open");
  const [view, setView] = useState<View>(openId ? "answers" : "result");
  if (openId) return <OpenCase id={openId} />;
  return (
    <>
      <PageTitle title="Compare" action={state.status === "ready" && <Tabs name="View" tabs={TABS} open={view} onOpen={setView} />}>
        Every model on the same exam, and which one should do this job.
      </PageTitle>
      {!job && <Empty title="Nothing to compare yet">Models are compared once a job has an exam.</Empty>}
      {job && (
        <Loaded state={state} empty="No exam for this job yet, so there is nothing to compare">
          {(comparison) => (view === "result" ? <Result comparison={comparison} /> : <ExamAnswers examId={comparison.exam_id} />)}
        </Loaded>
      )}
    </>
  );
}

function Result({ comparison }: { comparison: Comparison }) {
  const { results, max_score_drop: maxDrop } = comparison;
  return (
    <div className="space-y-6">
      <VerdictCard comparison={comparison} />
      <Card
        title="How far from today's model"
        note={`In points of score. The dot is what we measured, and the line is where the true gap likely lies. A model is close enough when its whole line is right of -${(maxDrop * 100).toFixed(0)}.`}
      >
        <GapChart results={results} maxDrop={maxDrop} />
      </Card>
      <Card title="Every number" note={`${comparison.cases} questions, locked on ${shortDate(comparison.locked_at)}. ${comparison.description}`} flush>
        <ResultTable results={results} />
      </Card>
    </div>
  );
}
