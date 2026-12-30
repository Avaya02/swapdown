"use client";

import { useState } from "react";
import { costText, speedText, useApp, type CaseDetail, type CaseSummary } from "@/lib/app";
import { AnswerCard, TextCard } from "./Answer";
import { BackLink, Card, Empty, Loaded, PageTitle, Tabs } from "./parts";
import { Cell, Head, OPEN_ROW, OpenCell, Table } from "./Table";

/** The exam, question by question. */
export function ExamAnswers({ examId }: { examId: string }) {
  const state = useApp<CaseSummary[]>(`/exams/${examId}/cases`);
  return (
    <Loaded state={state} empty="This exam has no questions">
      {(cases) => (cases.length ? <CaseTable cases={cases} /> : <Empty title="This exam has no questions" />)}
    </Loaded>
  );
}

function CaseTable({ cases }: { cases: CaseSummary[] }) {
  return (
    <Card title={`${cases.length} exam questions`} note="Open one to read its answer key beside what each model said." flush>
      <Table>
        <thead>
          <tr>
            <Head>Question</Head>
            <Head right>Number</Head>
          </tr>
        </thead>
        <tbody>
          {cases.map((item) => (
            <tr key={item.id} className={OPEN_ROW}>
              <OpenCell preview={item.preview} href={`/app/compare?open=${item.id}`} />
              <Cell right className="text-text/60">
                {item.position + 1}
              </Cell>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

export function OpenCase({ id }: { id: string }) {
  const state = useApp<CaseDetail>(`/cases/${id}`);
  const [label, setLabel] = useState("");
  return (
    <article>
      <BackLink href="/app/compare">All questions</BackLink>
      <Loaded state={state} empty="This question is gone">
        {(item) => {
          const answer = item.answers.find((candidate) => candidate.label === label) ?? item.answers[0];
          return (
            <>
              <PageTitle title="One exam question">What the models read, the right answer, and what each one said.</PageTitle>
              <TextCard title="The question" text={item.input} />
              {answer && (
                <div className="mt-6 mb-4">
                  <Tabs
                    name="Model"
                    tabs={item.answers.map((candidate) => ({ id: candidate.label, name: candidate.label }))}
                    open={answer.label}
                    onOpen={setLabel}
                  />
                </div>
              )}
              <div className="grid items-start gap-6 xl:grid-cols-2">
                <AnswerCard title="The answer key" note="What a right answer holds." text={JSON.stringify(item.answer_key)} />
                {answer && (
                  <AnswerCard
                    key={answer.label}
                    title={`What ${answer.label} said`}
                    note={`Speed: ${speedText(answer.latency_ms)}. Cost: ${costText(answer.cost_usd)}.`}
                    text={answer.output}
                  />
                )}
              </div>
            </>
          );
        }}
      </Loaded>
    </article>
  );
}
