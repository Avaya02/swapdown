"use client";

import { callApp, costText, countText, dateTimeText, NOT_MEASURED, speedText, useApp, type CallDetail } from "@/lib/app";
import { AnswerCard, TextCard } from "./Answer";
import { ConfirmButton } from "./ConfirmButton";
import { BackLink, FactStrip, Loaded, PageTitle } from "./parts";

/** One call: what it took, what the model read, and what it answered. */
export function OpenCall({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const state = useApp<CallDetail>(`/calls/${id}`);
  return (
    <article>
      <BackLink href="/app/calls">All calls</BackLink>
      <Loaded state={state} empty="This call is gone">
        {(call) => (
          <>
            <PageTitle title={titleOf(call.input)} action={call.source === "received" && <DeleteCall id={id} onDeleted={onDeleted} />}>
              {[call.job_name, sourceText(call)].filter(Boolean).join(". ")}.
            </PageTitle>
            <FactStrip
              rows={[
                ["Model", call.model],
                ["When", dateTimeText(call.called_at)],
                ["Speed", speedText(call.latency_ms)],
                ["Cost", costText(call.cost_usd)],
                ["Tokens in", tokens(call.input_tokens)],
                ["Tokens out", tokens(call.output_tokens)],
              ]}
            />
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <TextCard title="What the model read" text={call.input} />
              <AnswerCard title="What it answered" text={call.output} />
            </div>
          </>
        )}
      </Loaded>
    </article>
  );
}

function DeleteCall({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  return (
    <ConfirmButton
      label="Delete call"
      title="Delete this call?"
      question="It can't be brought back."
      onConfirm={async () => {
        await callApp(`/calls/${id}`, "DELETE");
        onDeleted();
      }}
    />
  );
}

const tokens = (count: number | null) => (count === null ? NOT_MEASURED : countText(count));

/** A call has no name, so it goes by its first line. */
function titleOf(input: string): string {
  const line = input.trim().split("\n", 1)[0];
  return line.length > 70 ? `${line.slice(0, 70).trimEnd()}…` : line;
}

function sourceText(call: CallDetail): string {
  const origin = call.source === "received" ? "Sent with your key" : "Imported from saved files";
  const labels = Object.entries(call.metadata).filter(([name]) => name !== "step_name");
  return [origin, ...labels.map(([name, value]) => `${name}: ${value}`)].join(", ");
}
