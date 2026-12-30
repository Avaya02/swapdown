"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { answerFor } from "@/lib/answer";
import { costText, countText, speedText, useApp, type CaseDetail, type CaseSummary, type Comparison } from "@/lib/app";
import { cn } from "@/lib/utils";
import { AnswerCard, TextCard } from "./Answer";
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
            <Question id={list[place].id} today={today?.label} other={other} />
          </>
        ) : (
          <Empty title="This test has no questions" />
        )
      }
    </Loaded>
  );
}

function Question({ id, today, other }: { id: string; today: string | undefined; other: string }) {
  const state = useApp<CaseDetail>(`/cases/${id}`);
  return (
    <Loaded state={state} empty="This question is gone">
      {(item) => (
        <div className="grid items-start gap-6 xl:grid-cols-3">
          <TextCard title="What the models read" text={item.input} />
          {today && <ModelAnswer item={item} label={today} role="Today" />}
          {other === RIGHT_ANSWER ? (
            <AnswerCard key={other} title={RIGHT_ANSWER} note="What a good answer holds" text={JSON.stringify(item.answer_key)} />
          ) : (
            <ModelAnswer key={other} item={item} label={other} />
          )}
        </div>
      )}
    </Loaded>
  );
}

function ModelAnswer({ item, label, role }: { item: CaseDetail; label: string; role?: string }) {
  const answer = item.answers.find((candidate) => candidate.label === label);
  if (!answer) return <Empty title={`${label} has no answer here`} />;
  const measured = answer.latency_ms === null && answer.cost_usd === null ? "Not timed" : `${speedText(answer.latency_ms)}, ${costText(answer.cost_usd)}`;
  return <AnswerCard title={label} note={role ? `${role}. ${measured}` : measured} text={answer.output} />;
}

type TurnProps = { name: string; isOff: boolean; onTurn: () => void; icon: typeof ChevronLeft };

function Turn({ name, isOff, onTurn, icon: Icon }: TurnProps) {
  return (
    <button type="button" aria-label={name} disabled={isOff} onClick={onTurn} className={cn(QUIET_BUTTON, "size-10 px-0")}>
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
