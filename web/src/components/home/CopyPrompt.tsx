"use client";

import { useEffect, useState } from "react";

const BUTTON_TEXT = { ready: "Copy prompt", copied: "Copied", refused: "Select it below" };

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
    <div className="bg-panel">
      <div className="flex flex-col sm:flex-row sm:justify-between">
        <p className="truncate px-5 py-4 font-mono text-[14px] leading-7 sm:text-[16px]">
          <span aria-hidden className="mr-2.5 text-line">
            &gt;
          </span>
          {firstLine}
        </p>
        <button
          type="button"
          onClick={copy}
          className="h-15 min-w-36 shrink-0 cursor-pointer bg-text px-5 text-[16px] font-medium text-bg transition-opacity hover:opacity-85"
        >
          <span aria-live="polite">{BUTTON_TEXT[status]}</span>
        </button>
      </div>
      {(isUnfolded || status === "refused") && (
        <pre
          tabIndex={0}
          aria-label="The whole setup prompt"
          className="h-80 overflow-y-auto border-t border-text/15 p-5 font-mono text-[13px] leading-6 break-words whitespace-pre-wrap text-text/80"
        >
          {prompt.slice(firstLine.length).trim()}
        </pre>
      )}
    </div>
  );
}
