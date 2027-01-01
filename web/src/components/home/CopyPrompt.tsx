"use client";

import { useEffect, useState } from "react";

const BUTTON_TEXT = { ready: "copy", copied: "copied", refused: "select it below" };

/** The prompt's first line with a copy button. The whole text shows when asked for, or when copying is refused. */
export function CopyPrompt({ prompt, isUnfolded = false }: { prompt: string; isUnfolded?: boolean }) {
  const [status, setStatus] = useState<keyof typeof BUTTON_TEXT>("ready");
  const firstLine = prompt.slice(0, prompt.indexOf("\n"));

  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("ready"), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("copied");
    } catch {
      // Some browsers refuse clipboard access, so the whole text opens to be copied by hand.
      setStatus("refused");
    }
  }

  return (
    <div className="bg-panel font-mono text-[12px] sm:text-[15px]">
      <div className="flex h-11 items-stretch justify-between">
        <p className="truncate pl-4 leading-11 sm:pl-5">
          <span aria-hidden className="mr-2.5 text-line">
            &gt;
          </span>
          {firstLine}
        </p>
        <button
          type="button"
          onClick={copy}
          aria-label={status === "ready" ? "Copy the setup prompt" : undefined}
          className="shrink-0 cursor-pointer px-4 leading-11 text-text/75 transition-colors hover:text-text sm:px-5"
        >
          <span aria-live="polite">{BUTTON_TEXT[status]}</span>
        </button>
      </div>
      {(isUnfolded || status === "refused") && (
        <pre
          tabIndex={0}
          aria-label="The whole setup prompt"
          className="h-80 overflow-y-auto border-t border-text/15 p-5 text-[13px] leading-6 break-words whitespace-pre-wrap text-text/80"
        >
          {prompt.slice(firstLine.length).trim()}
        </pre>
      )}
    </div>
  );
}
