"use client";

import { useState } from "react";
import { costText, speedText, tidyJson, useApp, type CaseDetail, type CaseSummary } from "@/lib/app";
import { Empty, Text } from "../results/parts";
import { ListAndDetail, Loaded, RowList } from "./parts";

/** The exam, question by question. */
export function ExamAnswers({ examId }: { examId: string }) {
  const state = useApp<CaseSummary[]>(`/exams/${examId}/cases`);
  return (
    <Loaded state={state} empty="This exam has no questions.">
      {(cases) => <CaseList cases={cases} />}
    </Loaded>
  );
}

function CaseList({ cases }: { cases: CaseSummary[] }) {
  const [openId, setOpenId] = useState(cases[0]?.id);
  if (!openId) return <Empty>This exam has no questions.</Empty>;
  const rows = cases.map((item) => ({ id: item.id, preview: item.preview, note: `Case ${item.position + 1}` }));
  return (
    <ListAndDetail list={<RowList name="Exam cases" rows={rows} openId={openId} onOpen={setOpenId} />}>
      <OpenCase id={openId} />
    </ListAndDetail>
  );
}

function OpenCase({ id }: { id: string }) {
  const state = useApp<CaseDetail>(`/cases/${id}`);
  const [label, setLabel] = useState("");
  return (
    <Loaded state={state} empty="This case is gone.">
      {(item) => {
        const answer = item.answers.find((candidate) => candidate.label === label) ?? item.answers[0];
        return (
          <article className="space-y-8">
            <Text title="The question" text={item.input} />
            <div className="flex flex-wrap gap-2">
              {item.answers.map((candidate) => (
                <button
                  key={candidate.label}
                  type="button"
                  aria-pressed={candidate === answer}
                  onClick={() => setLabel(candidate.label)}
                  className={`rounded-full px-4 py-2 text-[14px] transition-colors ${
                    candidate === answer ? "bg-white/[0.1] text-text" : "text-text/60 hover:text-text"
                  }`}
                >
                  {candidate.label}
                </button>
              ))}
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
              <Text title="The answer key" text={JSON.stringify(item.answer_key, null, 2)} />
              {answer && (
                <div className="min-w-0">
                  <Text title={`What ${answer.label} said`} text={tidyJson(answer.output)} />
                  <p className="mt-3 text-[13px] text-text/60">
                    Speed: {speedText(answer.latency_ms)}. Cost: {costText(answer.cost_usd)}.
                  </p>
                </div>
              )}
            </div>
          </article>
        );
      }}
    </Loaded>
  );
}
