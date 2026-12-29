"use client";

import { useState, type MouseEvent } from "react";
import { useWidth } from "@/lib/useWidth";

const HEIGHT = 280;
const EDGE = { top: 16, right: 8, bottom: 44, left: 44 };
const GRID_STEP = 0.1;
const TIMES = ["Start", "Seen every example once", "Twice", "Three times"];

type Point = number[]; // [step, loss]
type LearningCurveProps = { training: Point[]; validation: Point[]; epochs: number };

// The error while a model trained. The kept-aside line falling too is the sign that it learned, not memorised.
export function LearningCurve({ training, validation, epochs }: LearningCurveProps) {
  const [box, width] = useWidth();
  const [open, setOpen] = useState<number | null>(null);
  const series = [
    { name: "Examples it trains on", points: training, color: "#f2f0ec" },
    { name: "Examples kept aside", points: validation, color: "#7ca6f5" },
  ].filter((line) => line.points.length > 0);
  const all = series.flatMap((line) => line.points);
  const lastStep = Math.max(...all.map(([step]) => step));
  const top = Math.max(...all.map(([, loss]) => loss)) * 1.07;
  const ticks = Array.from({ length: Math.floor(top / GRID_STEP) + 1 }, (_, index) => index * GRID_STEP);
  const x = (step: number) => EDGE.left + (step / lastStep) * (width - EDGE.left - EDGE.right);
  const y = (loss: number) => EDGE.top + (1 - loss / top) * (HEIGHT - EDGE.top - EDGE.bottom);

  function follow(event: MouseEvent<SVGSVGElement>) {
    const across = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const step = ((across - EDGE.left) / (width - EDGE.left - EDGE.right)) * lastStep;
    setOpen(Math.min(Math.max(step, 0), lastStep));
  }

  const shown = series.map((line) => (open === null ? line.points.at(-1)! : nearest(line.points, open)));
  return (
    <figure>
      <ul className="flex flex-wrap gap-x-8 gap-y-2 text-[14px] text-text/70">
        {series.map((line, index) => (
          <li key={line.name} className="flex items-center gap-2.5">
            <span className="h-0.5 w-6 rounded-full" style={{ background: line.color }} />
            {line.name}
            <span className="text-text tabular-nums">{shown[index][1].toFixed(3)}</span>
          </li>
        ))}
      </ul>
      <div ref={box} className="mt-4">
        <svg
          width={width}
          height={HEIGHT}
          className="block max-w-full"
          role="img"
          aria-label={`Error while training. ${series.map((line) => `${line.name}: from ${line.points[0][1].toFixed(3)} to ${line.points.at(-1)![1].toFixed(3)}`).join(". ")}.`}
          onMouseMove={follow}
          onMouseLeave={() => setOpen(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={EDGE.left} x2={width - EDGE.right} y1={y(tick)} y2={y(tick)} stroke="white" strokeOpacity="0.08" />
              <text x={EDGE.left - 12} y={y(tick) + 4} textAnchor="end" fontSize="12" className="fill-text/55 tabular-nums">
                {tick.toFixed(1)}
              </text>
            </g>
          ))}
          {Array.from({ length: epochs + 1 }, (_, seen) => (
            <text
              key={seen}
              x={x((lastStep * seen) / epochs)}
              y={HEIGHT - 14}
              textAnchor={seen === 0 ? "start" : seen === epochs ? "end" : "middle"}
              fontSize="12"
              className="fill-text/55"
            >
              {TIMES[seen] ?? `${seen} times`}
            </text>
          ))}
          {open !== null && <line x1={x(open)} x2={x(open)} y1={EDGE.top} y2={y(0)} stroke="white" strokeOpacity="0.25" />}
          {series.map((line) => (
            <polyline
              key={line.name}
              points={line.points.map(([step, loss]) => `${x(step)},${y(loss)}`).join(" ")}
              fill="none"
              stroke={line.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {series.map((line, index) => (
            <circle key={line.name} cx={x(shown[index][0])} cy={y(shown[index][1])} r="5" fill={line.color} stroke="#111110" strokeWidth="2" />
          ))}
        </svg>
      </div>
    </figure>
  );
}

function nearest(points: number[][], step: number): number[] {
  return points.reduce((best, point) => (Math.abs(point[0] - step) < Math.abs(best[0] - step) ? point : best));
}
