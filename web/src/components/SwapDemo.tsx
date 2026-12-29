"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ANSWER, BRAND, FINDINGS, RIVAL_POINTS, type Stage } from "@/lib/swapExample";
import { CrossIcon, MissedIcon, TickIcon } from "./Icons";
import { ScoreTrack } from "./ScoreTrack";

const READ_FIRST_MS = 4200; // Time to take in the "before" state before the panel swaps by itself.

type MarkLook = "right" | "wrong" | "missed" | "off";

// The same answer read by the same model, before and after training.
export function SwapDemo() {
  const [stage, setStage] = useState<Stage>("before");
  const [pointedAt, setPointedAt] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  // Swaps once by itself when the panel is on screen, unless the visitor has already chosen.
  useEffect(() => {
    const element = panel.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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

  return (
    <div>
      <div ref={panel} className="overflow-hidden rounded-[28px] border border-white/10 bg-panel shadow-[0_40px_80px_-24px_rgb(0_0_0/0.7)]">
        <div className="flex flex-col gap-5 border-b border-white/10 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[21px] leading-7 font-medium tracking-tight text-balance">
              What does this AI answer say about {BRAND}?
            </h2>
            <p className="mt-1 text-[15px] leading-6 text-text/60">A 4B model reads it. {BRAND} is a made-up shoe brand.</p>
          </div>
          <StageSwitch stage={stage} onChoose={choose} />
        </div>

        <div className="grid lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-4 p-6 text-[16px] leading-[1.75] text-text/60 sm:p-8 lg:space-y-5 lg:border-r lg:border-white/10 lg:text-[17px] lg:leading-[1.9]">
            {ANSWER.map((block) => (
              <p key={block.text} className={block.isListItem ? "border-l border-white/15 pl-4" : undefined}>
                <MarkedText text={block.text} stage={stage} pointedAt={pointedAt} />
              </p>
            ))}
          </div>
          <Findings stage={stage} onPoint={setPointedAt} />
        </div>

        <ScoreTrack stage={stage} />
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-[14px] leading-6 text-pretty text-text/60">
        We wrote this text and picked an example where the difference is clear. The findings are the model&apos;s real
        output, and the score comes from real answers.{" "}
        <Link href="/console#training" className="text-text/85 underline decoration-white/30 underline-offset-4 transition-colors hover:text-text">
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
          className={`relative cursor-pointer rounded-full px-5 py-2.5 text-[15px] font-medium whitespace-nowrap transition-colors duration-300 ${
            stage === option.id ? "text-bg" : "text-text/70 hover:text-text"
          }`}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}

function lookOf(quote: string, stage: Stage): MarkLook {
  const finding = FINDINGS.find((item) => item.quote === quote);
  if (!finding) return stage === "before" ? "wrong" : "off";
  return stage === "after" || finding.foundBefore ? "right" : "missed";
}

const MARK_LOOKS: Record<MarkLook, string> = {
  right: "mark-right text-text",
  wrong: "mark-wrong text-text",
  missed: "underline decoration-white/45 decoration-dashed underline-offset-[5px]",
  off: "",
};

function MarkedText({ text, stage, pointedAt }: { text: string; stage: Stage; pointedAt: string | null }) {
  const quotes = [...FINDINGS, ...RIVAL_POINTS].map((item) => item.quote).filter((quote) => text.includes(quote));
  quotes.sort((a, b) => text.indexOf(a) - text.indexOf(b));
  const parts = [];
  let position = 0;
  for (const quote of quotes) {
    const start = text.indexOf(quote);
    const look = pointedAt === quote ? "mark-pointed" : "";
    parts.push(text.slice(position, start));
    parts.push(
      <mark key={quote} className={`mark ${MARK_LOOKS[lookOf(quote, stage)]} ${look}`}>
        {quote}
      </mark>,
    );
    position = start + quote.length;
  }
  parts.push(text.slice(position));
  return parts;
}

function Findings({ stage, onPoint }: { stage: Stage; onPoint: (quote: string | null) => void }) {
  const found = FINDINGS.filter((item) => stage === "after" || item.foundBefore).length;
  const mixedUp = stage === "before" ? RIVAL_POINTS.length : 0;
  return (
    <div className="flex flex-col gap-9 border-t border-white/10 p-6 sm:p-8 lg:border-t-0">
      <PointList title={`About ${BRAND}`} total={`${found} of ${FINDINGS.length} found`}>
        {FINDINGS.map((item) => {
          const isFound = stage === "after" || item.foundBefore;
          return (
            <Point
              key={item.name}
              icon={isFound ? <TickIcon className="size-[18px] text-emerald-300" /> : <MissedIcon className="size-[18px] text-text/60" />}
              name={item.name}
              outcome={isFound ? item.kind : "Missed"}
              onPoint={(isOver) => onPoint(isOver ? item.quote : null)}
            />
          );
        })}
      </PointList>
      <PointList title="About its rivals" total={`${mixedUp} mixed up`}>
        {RIVAL_POINTS.map((item) => (
          <Point
            key={item.name}
            icon={mixedUp ? <CrossIcon className="size-[18px] text-rose-300" /> : <TickIcon className="size-[18px] text-emerald-300" />}
            name={item.name}
            outcome={mixedUp ? `Taken as ${BRAND}` : "Left out"}
            onPoint={(isOver) => onPoint(isOver ? item.quote : null)}
          />
        ))}
      </PointList>
    </div>
  );
}

function PointList({ title, total, children }: { title: string; total: string; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 text-[15px]">
        <h3 className="text-text/60">{title}</h3>
        <p aria-live="polite" className="tabular-nums">
          {total}
        </p>
      </div>
      <ul className="mt-3 divide-y divide-white/[0.08]">{children}</ul>
    </section>
  );
}

type PointProps = { icon: ReactNode; name: string; outcome: string; onPoint: (isOver: boolean) => void };

// Pointing at a row outlines the words it came from.
function Point({ icon, name, outcome, onPoint }: PointProps) {
  return (
    <li
      onPointerEnter={() => onPoint(true)}
      onPointerLeave={() => onPoint(false)}
      className="flex items-center gap-3 py-2 text-[16px]"
    >
      {icon}
      <span>{name}</span>
      <span className="ml-auto text-right text-[15px] text-text/60">{outcome}</span>
    </li>
  );
}
