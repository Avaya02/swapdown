"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { costText, countText, NOT_MEASURED, speedText, useApp, type Job, type TracePage } from "@/lib/app";
import { shortDate } from "@/lib/format";
import { OpenTrace } from "./OpenTrace";
import { BUTTON, Card, Empty, FIELD, Loaded, PageTitle, Pager } from "./parts";
import { Cell, Head, OPEN_ROW, OpenCell, Table } from "./Table";

/** Everything the app was sent: one row per agent run, or per call that stands alone. */
export function Traces() {
  const router = useRouter();
  const params = useSearchParams();
  const openId = params.get("open");
  const jobId = params.get("job") ?? "";
  const [filter, setFilter] = useState({ model: "", search: "", page: 0 });
  // Changes after a delete, so the list loads again.
  const [version, setVersion] = useState(0);
  const query = new URLSearchParams({ model: filter.model, search: filter.search, page: String(filter.page) });
  if (jobId) query.set("job_id", jobId);
  const state = useApp<TracePage>(openId ? null : `/traces?${query}`, version);
  const listAddress = jobId ? `/app?job=${jobId}` : "/app";

  if (openId) {
    return (
      <OpenTrace
        id={openId}
        back={listAddress}
        onDeleted={() => {
          setVersion(version + 1);
          router.replace(listAddress);
        }}
      />
    );
  }
  return (
    <>
      <PageTitle title="Traces">Every call to a model, newest first. An agent&apos;s calls are kept together as one trace.</PageTitle>
      <Filters filter={filter} jobId={jobId} onFilter={setFilter} />
      <Loaded state={state} empty="No traces yet">
        {(data) =>
          data.traces.length ? (
            <>
              <Totals totals={data.totals} />
              <TraceTable data={data} jobId={jobId} />
              <Pager page={filter.page} total={data.totals.traces} onPage={(page) => setFilter({ ...filter, page })} />
            </>
          ) : data.models.length ? (
            <Empty title="No trace matches">Try other words, or another model.</Empty>
          ) : (
            <Empty title="No traces yet">
              <p>Connect your app, and its first call shows up here within a minute.</p>
              <Link href="/app/connect" className={`mt-5 ${BUTTON}`}>
                Connect your app
              </Link>
            </Empty>
          )
        }
      </Loaded>
    </>
  );
}

type Filter = { model: string; search: string; page: number };
type FiltersProps = { filter: Filter; jobId: string; onFilter: (filter: Filter) => void };

function Filters({ filter, jobId, onFilter }: FiltersProps) {
  // Loaded apart from the list, so the choices stay while a page loads.
  const all = useApp<TracePage>("/traces");
  const jobs = useApp<Job[]>(jobId ? "/jobs" : null);
  const models = all.status === "ready" ? all.data.models : [];
  const job = jobs.status === "ready" ? jobs.data.find((item) => item.id === jobId) : undefined;
  if (!models.length) return null;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFilter({ ...filter, search: String(new FormData(event.currentTarget).get("search")), page: 0 });
  }

  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row">
      <form onSubmit={search} role="search" className="relative w-full sm:max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute top-3 left-3 size-4 text-text/50" />
        <input
          name="search"
          type="search"
          defaultValue={filter.search}
          placeholder="Search traces, then press Enter"
          aria-label="Search traces"
          enterKeyHint="search"
          className={`w-full pl-9 ${FIELD}`}
        />
      </form>
      <select aria-label="Model" value={filter.model} onChange={(event) => onFilter({ ...filter, model: event.target.value, page: 0 })} className={FIELD}>
        <option value="">All models</option>
        {models.map(({ model, calls }) => (
          <option key={model} value={model}>
            {model} ({countText(calls)})
          </option>
        ))}
      </select>
      {job && (
        <Link href="/app" aria-label={`Stop showing only ${job.name}`} className={`inline-flex items-center gap-2 ${FIELD} hover:bg-white/[0.06]`}>
          <span className="truncate">{job.name}</span>
          <X aria-hidden className="size-3.5 shrink-0 text-text/60" />
        </Link>
      )}
    </div>
  );
}

/** What the matching traces add up to. A gap in the measurements is said, not hidden. */
function Totals({ totals }: { totals: TracePage["totals"] }) {
  const measured = (count: number) => (count > 0 && count < totals.calls ? `for ${countText(count)} of ${countText(totals.calls)} calls` : "");
  const facts: [string, string, string][] = [
    ["Traces", countText(totals.traces), ""],
    ["Model calls", countText(totals.calls), ""],
    ["Average time per call", speedText(totals.mean_latency_ms), measured(totals.timed_calls)],
    ["Cost", totals.cost_usd === null ? NOT_MEASURED : `$${totals.cost_usd.toFixed(2)}`, measured(totals.priced_calls)],
  ];
  return (
    <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 lg:grid-cols-4">
      {facts.map(([name, value, note]) => (
        <div key={name} className="bg-panel px-5 py-4">
          <dt className="text-[13px] text-text/60">{name}</dt>
          <dd className={`mt-1 leading-8 tabular-nums ${value === NOT_MEASURED ? "text-[15px] text-text/60" : "text-[24px] font-medium tracking-[-0.015em]"}`}>{value}</dd>
          {note && <dd className="text-[13px] leading-5 text-text/60">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function TraceTable({ data, jobId }: { data: TracePage; jobId: string }) {
  const params = jobId ? `job=${jobId}&` : "";
  return (
    <Card title={`${countText(data.totals.traces)} ${data.totals.traces === 1 ? "trace" : "traces"}`} flush>
      <Table>
        <thead>
          <tr>
            <Head>What was asked</Head>
            <Head className="hidden sm:table-cell">Model</Head>
            <Head className="hidden xl:table-cell">Job</Head>
            <Head right className="hidden md:table-cell">
              Calls
            </Head>
            <Head right className="hidden lg:table-cell">
              Time
            </Head>
            <Head right className="hidden lg:table-cell">
              Cost
            </Head>
            <Head right>Date</Head>
          </tr>
        </thead>
        <tbody>
          {data.traces.map((trace) => (
            <tr key={trace.id} className={OPEN_ROW}>
              <OpenCell preview={trace.preview} href={`/app?${params}open=${trace.id}`} />
              <Cell className="hidden text-text/75 sm:table-cell">{firstAndMore(trace.models)}</Cell>
              <Cell className="hidden text-text/75 xl:table-cell">{trace.jobs.length ? firstAndMore(trace.jobs) : "Not named"}</Cell>
              <Cell right className="hidden text-text/75 md:table-cell">
                {countText(trace.calls)}
              </Cell>
              <Measured text={speedText(trace.latency_ms)} />
              <Measured text={costText(trace.cost_usd)} />
              <Cell right className="text-text/60">
                {shortDate(trace.started_at)}
              </Cell>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Measured({ text }: { text: string }) {
  return (
    <Cell right className={`hidden lg:table-cell ${text === NOT_MEASURED ? "text-[13px] text-text/45" : "text-text/75"}`}>
      {text}
    </Cell>
  );
}

const firstAndMore = (names: string[]) => (names.length > 1 ? `${names[0]} and ${names.length - 1} more` : names[0]);
