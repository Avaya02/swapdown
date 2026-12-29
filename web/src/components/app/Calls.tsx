"use client";

import { useState, type FormEvent } from "react";
import { shortDate } from "@/lib/console";
import {
  callApp,
  costText,
  countText,
  NOT_MEASURED,
  speedText,
  tidyJson,
  useApp,
  type CallDetail,
  type CallPage,
} from "@/lib/app";
import { Empty, Facts, Text } from "../console/parts";
import { DeleteButton, FIELD, ListAndDetail, Loaded, PageTitle, Pager, QUIET_BUTTON, RowList } from "./parts";

export function Calls() {
  const [filter, setFilter] = useState({ model: "", search: "", page: 0 });
  // Changes after a delete, so the lists load again.
  const [version, setVersion] = useState(0);
  const query = new URLSearchParams({ model: filter.model, search: filter.search, page: String(filter.page) });
  const state = useApp<CallPage>(`/calls?${query}`, version);
  // Kept while the next page loads, so the filter does not lose its choices.
  const all = useApp<CallPage>("/calls", version);
  const models = all.status === "ready" ? all.data.models : [];

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("search"));
    setFilter({ ...filter, search: text, page: 0 });
  }

  return (
    <>
      <PageTitle title="Calls">
        Copies of the model calls this workspace holds, newest first. Personal details were removed before they were
        saved.
      </PageTitle>
      <div className="mb-6 flex flex-wrap gap-3">
        <form onSubmit={search} role="search" className="flex w-full min-w-0 gap-3 sm:w-auto sm:flex-1">
          <input name="search" type="search" placeholder="Find words in a call" aria-label="Find words in a call" className={`min-w-0 flex-1 sm:max-w-sm ${FIELD}`} />
          <button type="submit" className={QUIET_BUTTON}>
            Search
          </button>
        </form>
        <select
          aria-label="Model"
          value={filter.model}
          onChange={(event) => setFilter({ ...filter, model: event.target.value, page: 0 })}
          className={FIELD}
        >
          <option value="">Every model</option>
          {models.map(({ model, calls }) => (
            <option key={model} value={model}>
              {model} ({countText(calls)})
            </option>
          ))}
        </select>
      </div>
      <Loaded state={state} empty="No calls yet.">
        {(page) => (
          <CallList
            key={`${query}, ${version}`}
            page={page}
            pageNumber={filter.page}
            onPage={(next) => setFilter({ ...filter, page: next })}
            onDeleted={() => {
              setFilter({ ...filter, page: 0 });
              setVersion(version + 1);
            }}
          />
        )}
      </Loaded>
    </>
  );
}

type CallListProps = { page: CallPage; pageNumber: number; onPage: (page: number) => void; onDeleted: () => void };

function CallList({ page, pageNumber, onPage, onDeleted }: CallListProps) {
  const [openId, setOpenId] = useState(page.calls[0]?.id);
  if (!openId) {
    return (
      <Empty>
        {page.models.length ? "No call matches this search." : "No calls yet. The Connect page shows how to send the first one."}
      </Empty>
    );
  }
  const rows = page.calls.map((call) => ({ id: call.id, preview: call.preview, note: `${call.model}, ${shortDate(call.called_at)}` }));
  return (
    <ListAndDetail
      list={
        <>
          <p className="mb-3 text-[14px] text-text/60">{countText(page.total)} calls</p>
          <RowList name="Calls" rows={rows} openId={openId} onOpen={setOpenId} />
          <Pager page={pageNumber} total={page.total} onPage={onPage} />
        </>
      }
    >
      <OpenCall id={openId} onDeleted={onDeleted} />
    </ListAndDetail>
  );
}

function OpenCall({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const state = useApp<CallDetail>(`/calls/${id}`);
  return (
    <Loaded state={state} empty="This call is gone.">
      {(call) => (
        <article>
          <Facts
            rows={[
              ["Model", call.model],
              ["Job", call.job_name ?? "Not named by the sender"],
              ["When", new Date(call.called_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })],
              ["Speed", speedText(call.latency_ms)],
              ["Cost", costText(call.cost_usd)],
              ["Tokens", tokensText(call)],
              ["How it got here", call.source === "received" ? "Sent with your key" : "Imported from saved files"],
              ...Object.entries(call.metadata).map(([name, value]): [string, string] => [name, value]),
            ]}
          />
          <div className="mt-8 grid gap-6 xl:grid-cols-2">
            <Text title="What the model read" text={tidyJson(call.input)} />
            <Text title="What it answered" text={tidyJson(call.output)} />
          </div>
          {call.source === "received" && (
            <DeleteButton
              label="Delete this call"
              question="Delete this call? It can't be brought back."
              onDelete={async () => {
                await callApp(`/calls/${id}`, "DELETE");
                onDeleted();
              }}
            />
          )}
        </article>
      )}
    </Loaded>
  );
}

function tokensText(call: CallDetail): string {
  if (call.input_tokens === null || call.output_tokens === null) return NOT_MEASURED;
  return `${countText(call.input_tokens)} in, ${countText(call.output_tokens)} out`;
}
