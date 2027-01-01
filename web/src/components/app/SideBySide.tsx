"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { answerFor } from "@/lib/answer";
import { costText, countText, speedText, useApp, type CaseDetail, type CaseSummary, type Comparison } from "@/lib/app";
import { readMessages } from "@/lib/messages";
import { cn } from "@/lib/utils";
import { AnswerCard, TextCard } from "./Answer";
import { MessagesCard } from "./Messages";
import { Empty, FIELD, Loaded, QUIET_BUTTON } from "./parts";

const RIGHT_ANSWER = "The right answer";

/** One test question at a time, with today's answer beside another model's. */
export function SideBySide({ comparison }: { comparison: Comparison }) {
  const { today, pick } = answerFor(comparison);
  const cases = useApp<CaseSummary[]>(`/exams/${comparison.exam_id}/cases`);
  const [place, setPlace] = useState(0);
  const [other, setOther] = useState(pick?.label ?? RIGHT_ANSWER);
  const others = [...comparison.results.filter((row) => row !== today).map((row) => row.label), RIGHT_ANSWER];
  return (
    <Loaded state={cases} empty="This test has no questions">
      {(list) =>
        list.length ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Turn name="Previous question" isOff={place === 0} onTurn={() => setPlace(place - 1)} icon={ChevronLeft} />
                <Turn name="Next question" isOff={place === list.length - 1} onTurn={() => setPlace(place + 1)} icon={ChevronRight} />
                <p aria-live="polite" className="ml-2 text-[14px] text-text/65 tabular-nums">
                  Question {countText(place + 1)} of {countText(list.length)}
                </p>
              </div>
              <label className="flex items-center gap-3 text-[14px] text-text/65">
                Compare with
                <select value={other} onChange={(event) => setOther(event.target.value)} className={FIELD}>
                  {others.map((label) => (
                    <option key={label}>{label}</option>
                  ))}
                </select>
              </label>
            </div>
            <Question id={list[place].id} today={today?.label} other={other} grader={comparison.graded_by} />
          </>
        ) : (
          <Empty title="Its questions are deleted">They were copies of your calls, so they went when the calls did. The scores stay.</Empty>
        )
      }
    </Loaded>
  );
}

type QuestionProps = { id: string; today: string | undefined; other: string; grader: string };

function Question({ id, today, other, grader }: QuestionProps) {
  const state = useApp<CaseDetail>(`/cases/${id}`);
  return (
    <Loaded state={state} empty="This question is gone">
      {(item) => {
        const messages = readMessages(item.input);
        const note = grader ? `What a good answer holds, written by ${grader}` : "What a good answer holds";
        const key = typeof item.answer_key === "string" ? item.answer_key : JSON.stringify(item.answer_key);
        return (
          <div className="grid items-start gap-6 xl:grid-cols-3">
            {messages ? <MessagesCard title="What the models read" messages={messages} /> : <TextCard title="What the models read" text={item.input} />}
            {today && <ModelAnswer item={item} label={today} role="Today" />}
            {other === RIGHT_ANSWER ? <AnswerCard key={other} title={RIGHT_ANSWER} note={note} text={key} /> : <ModelAnswer key={other} item={item} label={other} />}
          </div>
        );
      }}
    </Loaded>
  );
}

function ModelAnswer({ item, label, role }: { item: CaseDetail; label: string; role?: string }) {
  const answer = item.answers.find((candidate) => candidate.label === label);
  if (!answer) return <Empty title={`${label} has no answer here`} />;
  const measured = answer.latency_ms === null && answer.cost_usd === null ? "Not timed" : `${speedText(answer.latency_ms)}, ${costText(answer.cost_usd)}`;
  const note = role ? `${role}. ${measured}` : measured;
  return (
    <div className="min-w-0 space-y-3">
      <AnswerCard title={label} note={note} text={answer.output || "No answer"} />
      {answer.is_right !== null && (
        <p className="px-1 text-[14px] leading-6 text-pretty text-text/75">
          <span className={answer.is_right ? "text-emerald-400" : "text-amber-400"}>{answer.is_right ? "Marked right" : "Marked wrong."}</span> {!answer.is_right && answer.why}
        </p>
      )}
    </div>
  );
}

type TurnProps = { name: string; isOff: boolean; onTurn: () => void; icon: typeof ChevronLeft };

function Turn({ name, isOff, onTurn, icon: Icon }: TurnProps) {
  return (
    <button type="button" aria-label={name} disabled={isOff} onClick={onTurn} className={cn(QUIET_BUTTON, "size-10 px-0")}>
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
