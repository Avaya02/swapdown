import { pct } from "@/lib/format";
import { NOT_MEASURED, speedText, type ResultRow } from "@/lib/app";
import { Cell, Head, ROW, Table } from "./Table";

// Long column names take two lines, so the whole table fits a laptop.
const WRAP = "py-2.5 leading-4 whitespace-normal";

/** Every number behind the verdict. A gap says "not measured", never zero. */
export function ResultTable({ results }: { results: ResultRow[] }) {
  const measures = [...new Set(results.flatMap((row) => Object.keys(row.measures)))];
  const notes = results.filter((row) => row.note);
  return (
    <>
      <Table minWidth="min-w-[62rem]">
        <thead>
          <tr>
            <Head>Model</Head>
            <Head right>Score</Head>
            {measures.map((name) => (
              <Head key={name} right className={WRAP}>
                {name}
              </Head>
            ))}
            <Head right className={WRAP}>Average speed</Head>
            <Head right className={WRAP}>Cost per 1,000 calls</Head>
            <Head right className={WRAP}>
              Price per 1M tokens, in / out
            </Head>
          </tr>
        </thead>
        <tbody>
          {results.map((row) => (
            <tr key={row.label} className={ROW}>
              <Cell>
                {row.label}
                {row.kind === "current" && <span className="ml-2 text-[13px] text-text/55">In use today</span>}
              </Cell>
              <Cell right className="font-medium">
                {pct(row.score)}
              </Cell>
              {measures.map((name) => (
                <Number key={name} text={name in row.measures ? pct(row.measures[name]) : NOT_MEASURED} />
              ))}
              <Number text={speedText(row.mean_latency_ms)} />
              <Number text={row.cost_per_thousand === null ? NOT_MEASURED : `$${row.cost_per_thousand.toFixed(2)}`} />
              <Number text={priceText(row)} />
            </tr>
          ))}
        </tbody>
      </Table>
      {notes.length > 0 && (
        <ul className="space-y-1.5 border-t border-white/10 px-5 py-4 text-[13px] leading-5 text-pretty text-text/60">
          {notes.map((row) => (
            <li key={row.label} className="max-w-4xl">
              <span className="text-text">{row.label}:</span> {row.note}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const NO_PRICE = "no price";

function Number({ text }: { text: string }) {
  const isGap = text === NOT_MEASURED || text === NO_PRICE;
  return (
    <Cell right className={isGap ? "text-[13px] text-text/45" : ""}>
      {text}
    </Cell>
  );
}

function priceText(row: ResultRow): string {
  if (row.input_usd_per_million === null || row.output_usd_per_million === null) return NO_PRICE;
  return `$${row.input_usd_per_million.toFixed(2)} / $${row.output_usd_per_million.toFixed(2)}`;
}
