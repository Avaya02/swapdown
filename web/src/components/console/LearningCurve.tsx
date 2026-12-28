"use client";

import { useState, type MouseEvent } from "react";
import { trainingRun } from "@/lib/training";
import { useWidth } from "@/lib/useWidth";

const HEIGHT = 280;
const EDGE = { top: 16, right: 8, bottom: 44, left: 44 };
const TICKS = [0, 0.1, 0.2, 0.3];
const TOP = 0.32;
const SERIES = [
  { name: "Examples it trains on", points: trainingRun.training_loss, color: "#f2f0ec" },
  { name: "Examples kept aside", points: trainingRun.validation_loss, color: "#7ca6f5" },
];
const LAST_STEP = Math.max(...SERIES.flatMap((line) => line.points.map(([step]) => step)));

// The error while the 4B model trained. The kept-aside line falling too is the sign that it learned, not memorised.
export function LearningCurve() {
  const [box, width] = useWidth();
  const [open, setOpen] = useState<number | null>(null);
  const x = (step: number) => EDGE.left + (step / LAST_STEP) * (width - EDGE.left - EDGE.right);
  const y = (loss: number) => EDGE.top + (1 - loss / TOP) * (HEIGHT - EDGE.top - EDGE.bottom);

  function follow(event: MouseEvent<SVGSVGElement>) {
    const across = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const step = ((across - EDGE.left) / (width - EDGE.left - EDGE.right)) * LAST_STEP;
    setOpen(Math.min(Math.max(step, 0), LAST_STEP));
  }

  const shown = SERIES.map((line) => (open === null ? line.points.at(-1)! : nearest(line.points, open)));
  return (
    <figure>
      <ul className="flex flex-wrap gap-x-8 gap-y-2 text-[14px] text-text/70">
        {SERIES.map((line, index) => (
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
          aria-label={`Error while training. On the examples kept aside it fell from ${SERIES[1].points[0][1]} to ${SERIES[1].points.at(-1)![1]}.`}
          onMouseMove={follow}
          onMouseLeave={() => setOpen(null)}
        >
          {TICKS.map((tick) => (
            <g key={tick}>
              <line x1={EDGE.left} x2={width - EDGE.right} y1={y(tick)} y2={y(tick)} stroke="white" strokeOpacity="0.08" />
              <text x={EDGE.left - 12} y={y(tick) + 4} textAnchor="end" fontSize="12" className="fill-text/55 tabular-nums">
                {tick.toFixed(1)}
              </text>
            </g>
          ))}
          <text x={EDGE.left} y={HEIGHT - 14} fontSize="12" className="fill-text/55">
            Start
          </text>
          <text x={x(LAST_STEP / 2)} y={HEIGHT - 14} textAnchor="middle" fontSize="12" className="fill-text/55">
            Seen every example once
          </text>
          <text x={width - EDGE.right} y={HEIGHT - 14} textAnchor="end" fontSize="12" className="fill-text/55">
            Twice
          </text>
          {open !== null && <line x1={x(open)} x2={x(open)} y1={EDGE.top} y2={y(0)} stroke="white" strokeOpacity="0.25" />}
          {SERIES.map((line) => (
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
          {SERIES.map((line, index) => (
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
