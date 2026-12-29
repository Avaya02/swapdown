"use client";

import { useState } from "react";
import { pct } from "@/lib/format";
import { MODEL_NAMES, MODEL_ORDER, trainingRun, type ModelKey } from "@/lib/training";
import { useWidth } from "@/lib/useWidth";

const ROW = 64;
const TICKS = [0, 0.25, 0.5, 0.75, 1];
const ACCENT = "#7ca6f5";

// One row per model. A trained model's row runs from its score before training to its score after.
export function ScoreChart() {
  const [box, width] = useWidth();
  const [open, setOpen] = useState<ModelKey | null>(null);
  const isNarrow = width < 560;
  const left = isNarrow ? 4 : 190;
  const right = 56;
  const top = isNarrow ? 26 : 8;
  const x = (share: number) => left + share * (width - left - right);
  const height = top + ROW * MODEL_ORDER.length + 28;
  return (
    <figure>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-text/70">
        <Legend fill="#111110" stroke="#a9a7a3" name="Before training" />
        <Legend fill={ACCENT} stroke={ACCENT} name="After training" />
        <Legend fill="#a9a7a3" stroke="#a9a7a3" name="For comparison" />
      </ul>
      <div ref={box} className="mt-5">
        <svg width={width} height={height} className="block max-w-full" role="img" aria-label="Score of each model on the exam. The table below has every number.">
          {TICKS.map((tick) => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={top} y2={height - 28} stroke="white" strokeOpacity="0.08" />
              <text x={x(tick)} y={height - 8} textAnchor={isNarrow && tick === 0 ? "start" : "middle"} fontSize="12" className="fill-text/55 tabular-nums">
                {pct(tick, 0)}
              </text>
            </g>
          ))}
          {MODEL_ORDER.map((key, index) => {
            const { before, after } = trainingRun.models[key];
            const y = top + ROW * (index + 0.5);
            return (
              <g key={key} onMouseEnter={() => setOpen(key)} onMouseLeave={() => setOpen(null)}>
                <rect x={0} y={y - ROW / 2} width={width} height={ROW} fill="white" fillOpacity={open === key ? 0.03 : 0} />
                <text x={isNarrow ? left : 0} y={isNarrow ? y - 20 : y + 5} fontSize="15" className={before ? "fill-text" : "fill-text/70"}>
                  {MODEL_NAMES[key]}
                </text>
                {before && (
                  <>
                    <line x1={x(before.score) + 7} x2={x(after.score)} y1={y} y2={y} stroke={ACCENT} strokeOpacity="0.45" strokeWidth="2" />
                    <circle cx={x(before.score)} cy={y} r="6" fill="#111110" stroke="#a9a7a3" strokeWidth="2" />
                    <text x={x(before.score) - 14} y={y + 5} textAnchor="end" fontSize="14" className="fill-text/65 tabular-nums">
                      {pct(before.score)}
                    </text>
                  </>
                )}
                <circle cx={x(after.score)} cy={y} r="7" fill={before ? ACCENT : "#a9a7a3"} stroke="#111110" strokeWidth="2" />
                <text x={x(after.score) + 14} y={y + 5} fontSize="15" className={`tabular-nums ${before ? "fill-text font-medium" : "fill-text/70"}`}>
                  {pct(after.score)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ScoreTable open={open} />
    </figure>
  );
}

function Legend({ fill, stroke, name }: { fill: string; stroke: string; name: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <svg width="14" height="14" aria-hidden>
        <circle cx="7" cy="7" r="5" fill={fill} stroke={stroke} strokeWidth="2" />
      </svg>
      {name}
    </li>
  );
}

function ScoreTable({ open }: { open: ModelKey | null }) {
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-[15px] tabular-nums">
        <thead className="text-[14px] text-text/60">
          <tr className="border-b border-white/10">
            <th className="py-3 pr-4 font-normal">Model</th>
            <th className="py-3 pl-4 text-right font-normal">Praise found</th>
            <th className="py-3 pl-4 text-right font-normal">Criticism found</th>
            <th className="py-3 pl-4 text-right font-normal">Score</th>
            <th className="py-3 pl-4 text-right font-normal">Likely range</th>
          </tr>
        </thead>
        <tbody>
          {MODEL_ORDER.map((key) => {
            const { after, before } = trainingRun.models[key];
            return (
              <tr key={key} className={`border-b border-white/10 ${open === key ? "bg-white/[0.04]" : ""}`}>
                <th scope="row" className="py-3 pr-4 font-normal whitespace-nowrap">
                  {MODEL_NAMES[key]}
                  {before && ", trained"}
                </th>
                <td className="py-3 pl-4 text-right">{pct(after.praise, 0)}</td>
                <td className="py-3 pl-4 text-right">{pct(after.criticism, 0)}</td>
                <td className="py-3 pl-4 text-right">{pct(after.score)}</td>
                <td className="py-3 pl-4 text-right whitespace-nowrap text-text/60">
                  {pct(after.low, 0)} to {pct(after.high, 0)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
