"use client";

import { pointsText, type ResultRow } from "@/lib/app";
import { useWidth } from "@/lib/useWidth";
import { Status } from "../results/parts";
import { Empty } from "./parts";

const ROW = 60;
const AXIS = 32;
const ACCENT = "#7ca6f5";
// Models further behind than this are named below, or the close ones would share a few pixels.
const FURTHEST = -0.15;

type GapRow = ResultRow & { gap_low: number; gap_high: number };

/** One line per model: its likely distance from today's model, with the limit marked. */
export function GapChart({ results, maxDrop }: { results: ResultRow[]; maxDrop: number }) {
  const [box, width] = useWidth();
  const today = results.find((row) => row.kind === "current");
  const compared = results.filter((row): row is GapRow => row.gap_low !== null && row.gap_high !== null);
  const shown = compared.filter((row) => row.gap_low >= FURTHEST);
  const far = compared.filter((row) => row.gap_low < FURTHEST);
  if (!today || !compared.length) return <Empty title="There is nothing to measure against yet" />;

  const low = Math.floor(Math.min(-maxDrop, ...shown.map((row) => row.gap_low)) * 20 - 0.2) / 20;
  const high = Math.ceil(Math.max(0, ...shown.map((row) => row.gap_high)) * 20 + 0.2) / 20;
  const x = (gap: number) => 24 + ((gap - low) / (high - low)) * (width - 48);
  const ticks = Array.from({ length: Math.round((high - low) * 20) + 1 }, (_, index) => low + index / 20);
  const height = ROW * shown.length + AXIS;
  return (
    <figure ref={box}>
      {shown.length > 0 && (
        <svg width={width} height={height} className="block max-w-full" role="img" aria-label="Each model's likely distance from today's model. The list below has every number.">
          <rect x={0} y={0} width={x(-maxDrop)} height={height - AXIS} fill="white" fillOpacity="0.035" />
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={0} y2={height - AXIS} stroke="white" strokeOpacity={Math.abs(tick) < 0.001 ? 0.45 : 0.08} />
              <text x={x(tick)} y={height - 10} textAnchor="middle" fontSize="12" className="fill-text/60 tabular-nums">
                {Math.abs(tick) < 0.001 ? "Today" : pointsText(tick).replace(".0", "")}
              </text>
            </g>
          ))}
          {shown.map((row, index) => {
            const y = ROW * index + 40;
            return (
              <g key={row.label}>
                <text x={x(row.gap_low)} y={y - 16} fontSize="14" className="fill-text">
                  {row.label}
                </text>
                <line x1={x(row.gap_low)} x2={x(row.gap_high)} y1={y} y2={y} stroke={ACCENT} strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
                <circle cx={x(row.score - today.score)} cy={y} r="6" fill={ACCENT} stroke="#181817" strokeWidth="2" />
              </g>
            );
          })}
        </svg>
      )}
      <ul className="mt-4 divide-y divide-white/[0.07] border-t border-white/[0.07] text-[14px]">
        {[...shown, ...far].map((row) => (
          <li key={row.label} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[1fr_auto_10rem]">
            <span>{row.label}</span>
            <span className="text-text/60 tabular-nums">
              {pointsText(row.score - today.score)}, likely {pointsText(row.gap_low)} to {pointsText(row.gap_high)}
            </span>
            <Status tone={row.close_enough ? "good" : "bad"}>{row.close_enough ? "Close enough" : "Not proven"}</Status>
          </li>
        ))}
      </ul>
      {far.length > 0 && <p className="mt-1 text-[13px] text-text/60">Too far behind to draw: {far.map((row) => row.label).join(", ")}.</p>}
    </figure>
  );
}
