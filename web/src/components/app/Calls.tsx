"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { countText, useApp, type CallPage } from "@/lib/app";
import { CallTable } from "./CallTable";
import { OpenCall } from "./OpenCall";
import { Card, Empty, FIELD, Loaded, PageTitle, Pager } from "./parts";

export function Calls() {
  const router = useRouter();
  const openId = useSearchParams().get("open");
  const [filter, setFilter] = useState({ model: "", search: "", page: 0 });
  // Changes after a delete, so the lists load again.
  const [version, setVersion] = useState(0);
  const query = new URLSearchParams({ model: filter.model, search: filter.search, page: String(filter.page) });
  const state = useApp<CallPage>(`/calls?${query}`, version);
  // Kept while the next page loads, so the filter does not lose its choices.
  const all = useApp<CallPage>("/calls", version);
  const models = all.status === "ready" ? all.data.models : [];

  if (openId) {
    return (
      <OpenCall
        id={openId}
        onDeleted={() => {
          setVersion(version + 1);
          router.replace("/app/calls");
        }}
      />
    );
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("search"));
    setFilter({ ...filter, search: text, page: 0 });
  }

  return (
    <>
      <PageTitle title="Calls">
        Copies of your app&apos;s model calls, newest first. Personal details were removed before they were saved.
      </PageTitle>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <form onSubmit={search} role="search" className="relative w-full sm:max-w-sm">
          <Search aria-hidden className="pointer-events-none absolute top-3 left-3 size-4 text-text/50" />
          <input
            name="search"
            type="search"
            defaultValue={filter.search}
            placeholder="Search calls, then press Enter"
            aria-label="Search calls"
            enterKeyHint="search"
            className={`w-full pl-9 ${FIELD}`}
          />
        </form>
        <select
          aria-label="Model"
          value={filter.model}
          onChange={(event) => setFilter({ ...filter, model: event.target.value, page: 0 })}
          className={FIELD}
        >
          <option value="">All models</option>
          {models.map(({ model, calls }) => (
            <option key={model} value={model}>
              {model} ({countText(calls)})
            </option>
          ))}
        </select>
      </div>
      <Loaded state={state} empty="No calls yet">
        {(page) =>
          page.calls.length ? (
            <>
              <Card title={`${countText(page.total)} ${page.total === 1 ? "call" : "calls"}`} flush>
                <CallTable calls={page.calls} />
              </Card>
              <Pager page={filter.page} total={page.total} onPage={(next) => setFilter({ ...filter, page: next })} />
            </>
          ) : page.models.length ? (
            <Empty title="No call matches">Try other words, or another model.</Empty>
          ) : (
            <Empty title="No calls yet">The Connect page shows how to send the first one.</Empty>
          )
        }
      </Loaded>
    </>
  );
}
