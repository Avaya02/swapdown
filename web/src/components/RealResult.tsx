"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pct } from "@/lib/format";
import { trainingRun } from "@/lib/training";

const READ_FIRST_MS = 2600; // Time to take in the "before" state before the panel changes by itself.

type Stage = "before" | "after";

const { student, big } = trainingRun.models;

// The two halves the score is the average of.
const PARTS = [
  { name: "Praise found", key: "praise" },
  { name: "Criticism found", key: "criticism" },
] as const;

/** One model on a real job, before and after training, next to the big model that does the job today. */
export function RealResult() {
  const [stage, setStage] = useState<Stage>("before");
  const panel = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  // Changes once by itself when the panel is on screen, unless the visitor has already chosen.
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (!entry.isIntersecting || touched.current) return;
        timer = setTimeout(() => {
          if (!touched.current) setStage("after");
          observer.disconnect();
        }, READ_FIRST_MS);
      },
      { threshold: 0.45 },
    );
    observer.observe(element);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  function choose(next: Stage) {
    touched.current = true;
    setStage(next);
  }

  const shown = stage === "before" ? student.before! : student.after;
  return (
    <div>
      <div ref={panel} className="overflow-hidden rounded-[28px] border border-white/10 bg-panel shadow-[0_40px_80px_-24px_rgb(0_0_0/0.7)]">
        <div className="flex flex-col gap-5 border-b border-white/10 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[21px] leading-7 font-medium tracking-tight text-balance">A small model, on a real product&apos;s job</h2>
            <p className="mt-1 max-w-xl text-[15px] leading-6 text-pretty text-text/60">
              It reads what AI assistants say about a brand, and lists each point of praise and criticism.
            </p>
          </div>
          <StageSwitch stage={stage} onChoose={choose} />
        </div>

        <div className="grid items-center gap-x-12 gap-y-6 p-6 sm:p-8 lg:grid-cols-[auto_1fr] lg:py-12">
          <p className="flex items-center gap-5" aria-live="polite">
            <span className="min-w-[3.1em] text-[52px] leading-none font-medium tracking-[-0.035em] tabular-nums sm:text-[72px]">
              {pct(shown.score)}
            </span>
            <span className="max-w-[10rem] text-[15px] leading-[1.45] text-text/60">
              on {trainingRun.cases} real cases it never saw in training
            </span>
          </p>
          <Track share={shown.score} mark={big.after.score} label={`Big model today, ${pct(big.after.score)}`} />
        </div>

        <dl className="grid border-t border-white/10 sm:grid-cols-2 sm:divide-x sm:divide-white/10">
          {PARTS.map((part) => (
            <div key={part.key} className="border-white/10 p-6 not-first:border-t sm:p-8 sm:not-first:border-t-0">
              <dt className="text-[15px] text-text/60">{part.name}</dt>
              <dd className="mt-1 flex items-baseline justify-between gap-4 text-[21px] font-medium tabular-nums">
                {pct(shown[part.key], 0)}
                <span className="text-[14px] font-normal text-text/60">Big model {pct(big.after[part.key], 0)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-[14px] leading-6 text-pretty text-text/60">
        After training, the two are level; the small one is not better. The answers belong to a company, so only the
        numbers are shown.{" "}
        <Link href="/results" className="text-text/85 underline decoration-white/30 underline-offset-4 transition-colors hover:text-text">
          See how it was tested
        </Link>
      </p>
    </div>
  );
}

function StageSwitch({ stage, onChoose }: { stage: Stage; onChoose: (stage: Stage) => void }) {
  const options: { id: Stage; name: string }[] = [
    { id: "before", name: "Before training" },
    { id: "after", name: "After training" },
  ];
  return (
    <div role="group" aria-label="Which version of the model" className="relative grid shrink-0 grid-cols-2 rounded-full bg-white/[0.07] p-1">
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-text transition-transform duration-500 ease-swap motion-reduce:transition-none ${
          stage === "after" ? "translate-x-full" : ""
        }`}
      />
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={stage === option.id}
          onClick={() => onChoose(option.id)}
          className={`relative cursor-pointer rounded-full px-4 py-2.5 text-[15px] font-medium whitespace-nowrap transition-colors duration-300 sm:px-5 ${
            stage === option.id ? "text-bg" : "text-text/70 hover:text-text"
          }`}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}

// The score on one line from 0 to 100%, with the big model as the mark to reach.
function Track({ share, mark, label }: { share: number; mark: number; label: string }) {
  return (
    <div aria-hidden className="relative h-[74px] text-[14px] text-text/60">
      <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
      <div className="absolute inset-y-0 left-0" style={{ width: `${mark * 100}%` }}>
        <span className="absolute top-0 right-0 whitespace-nowrap">{label}</span>
        <span className="absolute top-[21px] right-0 h-[32px] w-px bg-text/80" />
      </div>
      <div
        className="absolute inset-y-0 left-0 transition-[width] duration-1000 ease-swap motion-reduce:transition-none"
        style={{ width: `${share * 100}%` }}
      >
        <span className="absolute top-1/2 right-0 h-[3px] w-full -translate-y-1/2 bg-linear-to-l from-emerald-300 to-emerald-300/0" />
        <span className="absolute top-1/2 -right-[7px] size-3.5 -translate-y-1/2 rounded-full bg-emerald-300 ring-2 ring-panel" />
        <span className="absolute right-0 bottom-0 whitespace-nowrap text-text">Small model</span>
      </div>
    </div>
  );
}
