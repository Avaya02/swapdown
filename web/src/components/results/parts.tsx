import type { ReactNode } from "react";
import { Heading } from "../home/parts";

/** The blue box that a chart stands in on the paper sections. */
export const PANEL = "on-ground p-5 sm:p-8";

/** A drawn heading with its note on the left, and the evidence on the right. */
export function Section({ title, note, children }: { title: string[]; note: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-10 py-14 lg:grid-cols-3 lg:py-20">
      <div>
        <Heading lines={title} />
        <p className="mt-5 max-w-[22rem] text-[15px] leading-6 text-pretty text-text/85">{note}</p>
      </div>
      <div className="min-w-0 lg:col-span-2">{children}</div>
    </section>
  );
}

export type Tone = "good" | "bad" | "quiet";

const DOTS: Record<Tone, string> = { good: "bg-emerald-400", bad: "bg-amber-400", quiet: "bg-white/30" };

// The colour only repeats what the words already say.
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`size-2 shrink-0 rounded-full ${DOTS[tone]}`} />
      {children}
    </span>
  );
}

export function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl>
      {rows.map(([name, value]) => (
        <div key={name} className="grid gap-x-6 gap-y-1 border-t border-text/15 py-5 last:border-b sm:grid-cols-[12rem_1fr] sm:items-baseline">
          <dt className="text-[16px] leading-6 font-medium text-figure">{name}</dt>
          <dd className="text-[16px] leading-6 text-pretty text-text/85 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
