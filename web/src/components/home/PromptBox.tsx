"use client";

import { type ReactNode, useState } from "react";
import { CopyPrompt } from "./CopyPrompt";
import { UNDERLINED } from "./parts";

export type PromptChoice = { name: string; prompt: string; note: ReactNode };

/** Both setup prompts, with what each one needs. The whole text stays folded until someone asks to read it. */
export function PromptBox({ choices }: { choices: PromptChoice[] }) {
  const [open, setOpen] = useState(0);
  const [isUnfolded, setIsUnfolded] = useState(false);
  const { name, prompt, note } = choices[open];

  return (
    <div className="min-w-0">
      {choices.length > 1 && (
        <div role="group" aria-label="Where your calls go" className="flex">
          {choices.map((choice, index) => (
            <button
              key={choice.name}
              type="button"
              aria-pressed={index === open}
              onClick={() => setOpen(index)}
              className="min-h-11 cursor-pointer px-3 text-[13px] text-text/85 transition-colors hover:text-text aria-pressed:bg-panel aria-pressed:text-text sm:px-5 sm:text-[15px]"
            >
              {choice.name}
            </button>
          ))}
        </div>
      )}
      <CopyPrompt key={name} prompt={prompt} isUnfolded={isUnfolded} />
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
