"use client";

import { type ReactNode, useEffect, useState } from "react";
import { UNDERLINED } from "./parts";

export type PromptChoice = { name: string; prompt: string; note: ReactNode };

const BUTTON_TEXT = { ready: "Copy prompt", copied: "Copied", refused: "Select it below" };

/** The setup prompt with its copy button. The whole text stays folded until someone asks to read it. */
export function PromptBox({ choices }: { choices: PromptChoice[] }) {
  const [open, setOpen] = useState(0);
  const [isUnfolded, setIsUnfolded] = useState(false);
  const [status, setStatus] = useState<keyof typeof BUTTON_TEXT>("ready");
  const { prompt, note } = choices[open];
  const firstLine = prompt.slice(0, prompt.indexOf("\n"));

  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("ready"), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  function choose(index: number) {
    setOpen(index);
    setStatus("ready");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("copied");
    } catch {
      // Some browsers refuse clipboard access, so the whole text opens to be copied by hand.
      setStatus("refused");
      setIsUnfolded(true);
    }
  }

  return (
    <div className="min-w-0 text-left">
      {choices.length > 1 && (
        <div role="group" aria-label="Where your calls go" className="flex">
          {choices.map((choice, index) => (
            <button
              key={choice.name}
              type="button"
              aria-pressed={index === open}
              onClick={() => choose(index)}
              className="min-h-11 cursor-pointer px-3 text-[13px] text-text/75 transition-colors hover:text-text aria-pressed:bg-panel aria-pressed:text-text sm:px-5 sm:text-[15px]"
            >
              {choice.name}
            </button>
          ))}
        </div>
      )}
      <div className="bg-panel">
        <div className="flex flex-col sm:flex-row sm:justify-between">
          <p className="truncate px-5 py-4 font-mono text-[14px] leading-6 xl:text-[15px]">
            <span aria-hidden className="mr-2.5 text-line">
              &gt;
            </span>
            {firstLine}
          </p>
          <button
            type="button"
            onClick={copy}
            className="h-14 min-w-36 shrink-0 cursor-pointer bg-text px-5 text-[16px] font-medium text-bg transition-opacity hover:opacity-85"
          >
            <span aria-live="polite">{BUTTON_TEXT[status]}</span>
          </button>
        </div>
        {isUnfolded && (
          <pre
            key={open}
            tabIndex={0}
            aria-label="The whole setup prompt"
            className="h-80 overflow-y-auto border-t border-text/15 p-5 font-mono text-[13px] leading-6 break-words whitespace-pre-wrap text-text/80"
          >
            {prompt.slice(firstLine.length).trim()}
          </pre>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 text-[15px] leading-6 text-text/85">
        <p className="py-2 text-pretty">{note}</p>
        <button
          type="button"
          aria-expanded={isUnfolded}
          onClick={() => setIsUnfolded(!isUnfolded)}
          className={`cursor-pointer py-2 ${UNDERLINED}`}
        >
          {isUnfolded ? "Fold it again" : "Read it first"}
        </button>
      </div>
    </div>
  );
}
