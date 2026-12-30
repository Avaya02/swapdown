"use client";

import { useState } from "react";
import { callApp, costText, countText, dateTimeText, speedText, tokensText, useApp, type Call } from "@/lib/app";
import { newMessages, readMessages } from "@/lib/messages";
import { AnswerCard, TextCard } from "./Answer";
import { ConfirmButton } from "./ConfirmButton";
import { MessagesCard } from "./Messages";
import { BackLink, FactStrip, Loaded, PageTitle } from "./parts";

type OpenTraceProps = { id: string; back: string; onDeleted: () => void };

/** One trace: its steps in order, and what the picked step read and answered. */
export function OpenTrace({ id, back, onDeleted }: OpenTraceProps) {
  const state = useApp<{ calls: Call[] }>(`/traces/${id}`);
  const [picked, setPicked] = useState(0);
  return (
    <article>
      <BackLink href={back}>All traces</BackLink>
      <Loaded state={state} empty="This trace is gone">
        {({ calls }) => {
          const place = Math.min(picked, calls.length - 1);
          const isReceived = calls.some((call) => call.source === "received");
          return (
            <>
              <PageTitle title={titleOf(calls[0].input)} action={isReceived && <DeleteTrace id={id} calls={calls.length} onDeleted={onDeleted} />}>
                {[isReceived ? "Sent with your key" : "Imported from saved files", dateTimeText(calls[0].called_at), ...labelsOf(calls[0])].join(", ")}.
              </PageTitle>
              {calls.length === 1 ? (
                <Step call={calls[0]} before={null} />
              ) : (
                <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
                  <StepList calls={calls} picked={place} onPick={setPicked} />
                  <Step key={calls[place].id} call={calls[place]} before={place > 0 ? calls[place - 1] : null} />
                </div>
              )}
            </>
          );
        }}
      </Loaded>
    </article>
  );
}

function StepList({ calls, picked, onPick }: { calls: Call[]; picked: number; onPick: (place: number) => void }) {
  return (
    <nav aria-label="Steps" className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-panel lg:sticky lg:top-20">
      <h2 className="px-5 py-4 text-[15px] leading-6 font-medium">{countText(calls.length)} steps</h2>
      <ol className="max-h-[40dvh] overflow-auto border-t border-white/10 lg:max-h-[70dvh]">
        {calls.map((call, place) => (
          <li key={call.id} className="border-t border-white/[0.07] first:border-t-0">
            <button
              type="button"
              aria-current={place === picked ? "step" : undefined}
              onClick={() => onPick(place)}
              className={`flex w-full cursor-pointer gap-3 px-5 py-3 text-left text-[14px] leading-5 -outline-offset-2 transition-colors ${
                place === picked ? "bg-white/[0.07]" : "hover:bg-white/[0.03]"
              }`}
            >
              <span className="w-4 shrink-0 text-text/50 tabular-nums">{place + 1}</span>
              <span className="min-w-0">
                <span className="block truncate">{call.job_name ?? "Not named"}</span>
                <span className="mt-0.5 block text-[13px] break-words text-text/60">{whatItDid(call)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Step({ call, before }: { call: Call; before: Call | null }) {
  const { messages, seen } = newMessages(call.input, before);
  const answer = readMessages(call.output);
  const note = seen ? `Only what is new. It also read the ${seen} messages of the steps before.` : undefined;
  return (
    <div className="min-w-0">
      <FactStrip
        rows={[
          ["Model", call.model],
          ["Job", call.job_name ?? "Not named"],
          ["Time", speedText(call.latency_ms)],
          ["Cost", costText(call.cost_usd)],
          ["Tokens in", tokensText(call.input_tokens)],
          ["Tokens out", tokensText(call.output_tokens)],
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {messages ? <MessagesCard title="What the model read" messages={messages} note={note} /> : <TextCard title="What the model read" text={call.input} />}
        {answer ? <MessagesCard title="What it answered" messages={answer} /> : <AnswerCard title="What it answered" text={call.output} />}
      </div>
    </div>
  );
}

function DeleteTrace({ id, calls, onDeleted }: { id: string; calls: number; onDeleted: () => void }) {
  return (
    <ConfirmButton
      label="Delete trace"
      title="Delete this trace?"
      question={calls > 1 ? `All ${countText(calls)} of its calls are deleted. They can't be brought back.` : "It can't be brought back."}
      onConfirm={async () => {
        await callApp(`/traces/${id}`, "DELETE");
        onDeleted();
      }}
    />
  );
}

/** What the sender noted about a call. Its step name is left out, because that is the job. */
function labelsOf(call: Call): string[] {
  return Object.entries(call.metadata)
    .filter(([name]) => name !== "step_name")
    .map(([name, value]) => `${name}: ${value}`);
}

/** A step in a few words: the tools it called, or that it answered. */
function whatItDid(call: Call): string {
  const tools = (readMessages(call.output) ?? []).flatMap((message) => message.toolCalls.map((tool) => tool.name));
  return tools.length ? `Called ${tools.join(", ")}` : "Answered";
}

/** A trace has no name, so it goes by the first line of what was asked. */
function titleOf(input: string): string {
  const asked = readMessages(input)?.find((message) => message.role === "user")?.content ?? input;
  const line = asked.trim().split("\n", 1)[0];
  return line.length > 70 ? `${line.slice(0, 70).trimEnd()}…` : line;
}
