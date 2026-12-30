"use client";

import { useId, useRef, useState } from "react";
import { BUTTON, QUIET_BUTTON } from "./parts";

type ConfirmButtonProps = { label: string; title: string; question: string; onConfirm: () => Promise<void> };

/** A button for something that can't be undone: it asks first, and says so when it fails. */
export function ConfirmButton({ label, title, question, onConfirm }: ConfirmButtonProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function confirm() {
    setIsBusy(true);
    setProblem("");
    try {
      await onConfirm();
      dialog.current?.close();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsBusy(false);
  }

  return (
    <>
      <button type="button" className={QUIET_BUTTON} onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={id}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-white/15 bg-panel p-6 text-left whitespace-normal text-text backdrop:bg-black/60"
      >
        <h2 id={id} className="text-[17px] font-medium">
          {title}
        </h2>
        <p className="mt-2 text-[14px] leading-6 text-text/70">{question}</p>
        <p role="alert" className="mt-3 text-[14px] text-amber-400 empty:hidden">
          {problem}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className={QUIET_BUTTON} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="button" className={BUTTON} disabled={isBusy} onClick={confirm}>
            {label}
          </button>
        </div>
      </dialog>
    </>
  );
}
