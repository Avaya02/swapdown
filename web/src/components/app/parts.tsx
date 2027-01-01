"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { countText, type ApiState } from "@/lib/app";

// 16px on a phone, because an iPhone zooms in on a field with smaller text.
export const FIELD =
  "h-10 rounded-lg border border-white/15 bg-panel px-3 text-[16px] text-text placeholder:text-text/45 focus-visible:outline-offset-0 sm:text-[14px]";
const ANY_BUTTON =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40";
export const BUTTON = `${ANY_BUTTON} bg-text text-bg hover:bg-white`;
export const QUIET_BUTTON = `${ANY_BUTTON} border border-white/15 text-text hover:bg-white/[0.06]`;

export function PageTitle({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[24px] leading-8 font-medium tracking-[-0.015em]">{title}</h1>
        {children && <p className="mt-1.5 max-w-2xl text-[14px] leading-6 text-pretty text-text/65">{children}</p>}
      </div>
      {action}
    </header>
  );
}

/** Above one opened call or example. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-4 inline-flex items-center gap-1.5 text-[14px] text-text/65 transition-colors hover:text-text">
      <ArrowLeft aria-hidden className="size-4" />
      {children}
    </Link>
  );
}

type CardProps = { title: string; note?: ReactNode; action?: ReactNode; flush?: boolean; className?: string; children?: ReactNode };

/** One titled block of a page. flush lets a table or list reach its edges. */
export function Card({ title, note, action, flush = false, className = "", children }: CardProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`min-w-0 overflow-hidden rounded-xl border border-white/10 bg-panel ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5 px-5 py-4">
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] leading-6 font-medium">
            {title}
          </h2>
          {note && <p className="mt-0.5 max-w-2xl text-[13px] leading-5 text-pretty text-text/60">{note}</p>}
        </div>
        {/* The margin keeps every header as tall as its title, with or without tabs. */}
        {action && <div className="-my-[7px] flex max-w-full">{action}</div>}
      </div>
      {children && <div className={flush ? "border-t border-white/10" : "px-5 pb-5"}>{children}</div>}
    </section>
  );
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-white/[0.07] text-[14px]">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-6 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-text/60">{name}</dt>
          <dd className="min-w-0 text-right break-words tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A row of short facts across the page. */
export function FactStrip({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-3 xl:grid-cols-6">
      {rows.map(([name, value]) => (
        <div key={name} className="min-w-0 bg-panel px-4 py-3">
          <dt className="text-[13px] text-text/60">{name}</dt>
          <dd className="mt-0.5 truncate text-[14px] tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 px-6 py-14 text-center">
      <p className="text-[15px] font-medium">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-md text-[14px] leading-6 text-pretty text-text/60">{children}</div>}
    </div>
  );
}

type LoadedProps<T> = { state: ApiState<T>; empty: string; children: (data: T) => ReactNode };

/** Shows the loading, error and empty states, and hands the data on once it is there. */
export function Loaded<T>({ state, empty, children }: LoadedProps<T>) {
  if (state.status === "loading") {
    return (
      <div role="status" aria-label="Loading" className="space-y-3 rounded-xl border border-white/10 bg-panel p-5">
        {["w-1/3", "w-full", "w-11/12", "w-full", "w-4/5"].map((width, index) => (
          <div key={index} className={`h-4 rounded bg-white/[0.06] ${width}`} />
        ))}
      </div>
    );
  }
  if (state.status === "error") return <Empty title="This did not load">{state.message}</Empty>;
  if (state.status === "empty") return <Empty title={empty} />;
  return children(state.data);
}

type TabsProps<T extends string> = { name: string; tabs: { id: T; name: string }[]; open: T; onOpen: (id: T) => void };

/** Two or more views of the same thing, one shown at a time. */
export function Tabs<T extends string>({ name, tabs, open, onOpen }: TabsProps<T>) {
  return (
    <div role="group" aria-label={name} className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-lg border border-white/10 bg-bg p-0.5">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={tab.id === open}
          onClick={() => onOpen(tab.id)}
          className={`h-8 rounded-md px-3 text-[13px] whitespace-nowrap transition-colors ${
            tab.id === open ? "bg-muted text-text" : "text-text/60 hover:text-text"
          }`}
        >
          {tab.name}
        </button>
      ))}
    </div>
  );
}

const PAGE_SIZE = 50; // the same as in src/swapdown/hosted

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  if (total <= PAGE_SIZE) return null;
  const first = page * PAGE_SIZE + 1;
  const last = Math.min(first + PAGE_SIZE - 1, total);
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-[13px] text-text/60 tabular-nums">
      <p>
        {countText(first)} to {countText(last)} of {countText(total)}
      </p>
      <div className="flex gap-2">
        <button type="button" className={QUIET_BUTTON} disabled={page === 0} onClick={() => onPage(page - 1)}>
          Back
        </button>
        <button type="button" className={QUIET_BUTTON} disabled={last === total} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
