import type { ReactNode } from "react";
import { pct } from "@/lib/format";
import { NOT_MEASURED, speedText, type ResultRow } from "@/lib/app";

/** Every number behind the verdict. A gap says "not measured", never zero. */
export function ResultTable({ results }: { results: ResultRow[] }) {
  const measures = [...new Set(results.flatMap((row) => Object.keys(row.measures)))];
  const notes = results.filter((row) => row.note);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[60rem] text-left text-[14px] tabular-nums">
          <thead className="align-bottom text-[13px] text-text/60">
            <tr className="border-b border-white/10">
              <th className="py-3 pr-3 font-normal">Model</th>
              <Head>Score</Head>
              {measures.map((name) => (
                <Head key={name}>{name}</Head>
              ))}
              <Head>Average speed</Head>
              <Head>Cost per 1,000 calls</Head>
              <Head>List price per million tokens, in / out</Head>
            </tr>
          </thead>
          <tbody>
            {results.map((row) => (
              <tr key={row.label} className="border-b border-white/10">
                <th scope="row" className="py-3 pr-3 font-normal whitespace-nowrap">
                  {row.label}
                  {row.kind === "current" && <span className="block text-[13px] text-text/60">In use today</span>}
                </th>
                <Cell>{pct(row.score)}</Cell>
                {measures.map((name) => (
                  <Cell key={name}>{name in row.measures ? pct(row.measures[name]) : NOT_MEASURED}</Cell>
                ))}
                <Cell>{speedText(row.mean_latency_ms)}</Cell>
                <Cell>{row.cost_per_thousand === null ? NOT_MEASURED : `$${row.cost_per_thousand.toFixed(2)}`}</Cell>
                <Cell>{priceText(row)}</Cell>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-5 max-w-2xl space-y-2 text-[14px] leading-6 text-pretty text-text/60">
        {notes.map((row) => (
          <li key={row.label}>
            <span className="text-text">{row.label}:</span> {row.note}
          </li>
        ))}
      </ul>
    </>
  );
}

function Head({ children }: { children: ReactNode }) {
  return <th className="max-w-32 py-3 pl-3 text-right font-normal">{children}</th>;
}

function Cell({ children }: { children: ReactNode }) {
  const isGap = children === NOT_MEASURED;
  return <td className={`py-3 pl-3 text-right whitespace-nowrap ${isGap ? "text-[13px] text-text/50" : ""}`}>{children}</td>;
}

function priceText(row: ResultRow): string {
  if (row.input_usd_per_million === null || row.output_usd_per_million === null) return "no price per token";
  return `$${row.input_usd_per_million.toFixed(2)} / $${row.output_usd_per_million.toFixed(2)}`;
}
