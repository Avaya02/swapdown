"use client";

import { useState, type ReactNode } from "react";
import { countText, type ApiState } from "@/lib/app";
import { Empty } from "../results/parts";

// 16px, because an iPhone zooms in on a field with smaller text.
export const FIELD =
  "rounded-xl border border-white/15 bg-panel px-4 py-2.5 text-[16px] text-text placeholder:text-text/45 focus-visible:outline-offset-0";
export const BUTTON =
  "rounded-full bg-text px-5 py-2.5 text-[15px] font-medium text-bg transition-opacity hover:opacity-85 disabled:opacity-50";
export const QUIET_BUTTON =
  "rounded-full border border-white/15 px-4 py-2 text-[14px] text-text/80 transition-colors hover:border-white/30 hover:text-text disabled:opacity-40 disabled:hover:border-white/15";

export function PageTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 className="text-[30px] leading-tight font-medium tracking-[-0.02em]">{title}</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-6 text-pretty text-text/60">{children}</p>
    </header>
  );
}

type LoadedProps<T> = { state: ApiState<T>; empty: ReactNode; children: (data: T) => ReactNode };

/** Shows the loading, error and empty states, and hands the data on once it is there. */
export function Loaded<T>({ state, empty, children }: LoadedProps<T>) {
  if (state.status === "loading") {
    return (
      <div role="status" aria-label="Loading" className="space-y-4">
        {["w-2/5", "w-full", "w-4/5"].map((width) => (
          <div key={width} className={`h-6 animate-pulse rounded-md bg-white/[0.06] motion-reduce:animate-none ${width}`} />
        ))}
      </div>
    );
  }
  if (state.status === "error") return <Empty>{state.message}</Empty>;
  if (state.status === "empty") return <Empty>{empty}</Empty>;
  return children(state.data);
}

type Row = { id: string; preview: string; note: string };
type RowListProps = { name: string; rows: Row[]; openId?: string; onOpen: (id: string) => void };

/** The left side of a list-and-detail page. */
export function RowList({ name, rows, openId, onOpen }: RowListProps) {
  return (
    <ul className="max-h-80 overflow-y-auto border-y border-white/10 lg:max-h-[calc(100dvh-17rem)]" aria-label={name}>
      {rows.map((row) => (
        <li key={row.id} className="border-b border-white/10 last:border-b-0">
          <button
            type="button"
            onClick={() => onOpen(row.id)}
            aria-pressed={row.id === openId}
            className={`block w-full px-3 py-3 text-left transition-colors ${
              row.id === openId ? "bg-white/[0.07]" : "hover:bg-white/[0.03]"
            }`}
          >
            <span className="line-clamp-2 text-[14px] leading-5 break-words">{row.preview}</span>
            <span className="mt-1.5 block text-[13px] text-text/60">{row.note}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ListAndDetail({ list, children }: { list: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0">{list}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const PAGE_SIZE = 50; // the same as in src/swapdown/hosted

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  if (total <= PAGE_SIZE) return null;
  const first = page * PAGE_SIZE + 1;
  const last = Math.min(first + PAGE_SIZE - 1, total);
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-[14px] text-text/60 tabular-nums">
      <button type="button" className={QUIET_BUTTON} disabled={page === 0} onClick={() => onPage(page - 1)}>
        Back
      </button>
      {countText(first)} to {countText(last)} of {countText(total)}
      <button type="button" className={QUIET_BUTTON} disabled={last === total} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

type DeleteButtonProps = { label: string; question: string; onDelete: () => Promise<void> };

/** Asks first, and says so when deleting fails. */
export function DeleteButton({ label, question, onDelete }: DeleteButtonProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function remove() {
    if (!window.confirm(question)) return;
    setIsBusy(true);
    setProblem("");
    await onDelete().catch((error: Error) => setProblem(error.message));
    setIsBusy(false);
  }

  return (
    <div className="mt-8">
      <button type="button" className={QUIET_BUTTON} disabled={isBusy} onClick={remove}>
        {label}
      </button>
      <p role="alert" className="mt-3 text-[15px] text-amber-400">
        {problem}
      </p>
    </div>
  );
}
