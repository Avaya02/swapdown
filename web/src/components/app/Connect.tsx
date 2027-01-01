"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { callApp, countText, dateTimeText, useApp, type ConnectInfo } from "@/lib/app";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "./ConfirmButton";
import { BUTTON, Card, Facts, Loaded, PageTitle, QUIET_BUTTON, Tabs } from "./parts";
import { curlExample, pythonExample, setupPrompt, typescriptExample } from "./sendExamples";

const POLL_MS = 3000;

/** Three steps from no key to the first trace. The last one completes itself when a call arrives. */
export function Connect() {
  const [version, setVersion] = useState(0);
  const state = useApp<ConnectInfo>("/connect", version);
  const isWaiting = state.status === "ready" && state.data.last_call_at === null;

  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => {
      if (!document.hidden) setVersion((current) => current + 1);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [isWaiting]);

  return (
    <>
      <PageTitle title="Connect your app">
        Your app keeps calling its own model. After each answer it sends us a copy, so if Swapdown is down, only the copies stop.
      </PageTitle>
      <Loaded state={state} empty="Nothing here yet">
        {(info) => (
          <div className="grid max-w-4xl gap-6">
            <KeyCard info={info} />
            <SendCard address={info.address} />
            <ArrivalCard lastCallAt={info.last_call_at} />
            <KeepCard days={info.keep_days} onDeleted={() => setVersion(version + 1)} />
          </div>
        )}
      </Loaded>
    </>
  );
}

function ArrivalCard({ lastCallAt }: { lastCallAt: string | null }) {
  return (
    <Card title="3. See the first call arrive">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status" className="flex items-center gap-3 text-[14px] leading-6">
          <span aria-hidden className={`size-2 shrink-0 rounded-full ${lastCallAt ? "bg-emerald-400" : "bg-amber-400"}`} />
          {lastCallAt ? `Connected. The newest call arrived on ${dateTimeText(lastCallAt)}.` : "Waiting for the first call. This page notices by itself."}
        </p>
        {lastCallAt && (
          <Link href="/app" className={QUIET_BUTTON}>
            See your traces
          </Link>
        )}
      </div>
    </Card>
  );
}

function KeyCard({ info }: { info: ConnectInfo }) {
  const [newKey, setNewKey] = useState("");
  const [problem, setProblem] = useState("");

  const makeKey = async () => setNewKey((await callApp<{ key: string }>("/key", "POST")).key);

  return (
    <Card title="1. Make a key" note="It lets your app send calls here. It can't read anything.">
      {newKey ? (
        <div>
          <p className="text-[14px] leading-6">
            Copy it now, because it will not be shown again. Save it on your server as <code className="font-mono text-[13px]">SWAPDOWN_KEY</code>.
          </p>
          <div className="mt-3 flex items-center gap-3 rounded-lg border border-white/15 bg-bg py-1 pr-1 pl-3">
            <code className="min-w-0 flex-1 font-mono text-[13px] break-all">{newKey}</code>
            <CopyButton text={newKey} />
          </div>
        </div>
      ) : (
        info.key && (
          <Facts
            rows={[
              ["Key", `Ends in ${info.key.last_four}`],
              ["Made on", shortDate(info.key.created_at)],
              ["Last used", info.key.last_used_at ? shortDate(info.key.last_used_at) : "Never"],
            ]}
          />
        )
      )}
      <div className={info.key || newKey ? "mt-5" : ""}>
        {info.key || newKey ? (
          <ConfirmButton label="Replace key" title="Replace your key?" question="The key in use now stops working at once." onConfirm={makeKey} />
        ) : (
          <button type="button" className={BUTTON} onClick={() => makeKey().catch((error: Error) => setProblem(error.message))}>
            Make a key
          </button>
        )}
      </div>
      <p role="alert" className="mt-3 text-[14px] text-amber-400 empty:hidden">
        {problem}
      </p>
    </Card>
  );
}

function KeepCard({ days, onDeleted }: { days: number; onDeleted: () => void }) {
  const [deleted, setDeleted] = useState<number | null>(null);
  return (
    <Card title="What we keep">
      <ul className="mb-5 space-y-2 text-[14px] leading-6 text-pretty text-text/75">
        <li>
          Before a call is saved, our own server removes emails, phone, card and bank numbers, Aadhaar, PAN, API keys, passwords and
          people&apos;s full names. It can miss some, so leave out what you can.
        </li>
        <li>Calls sent with your key are deleted after {days} days. Backups hold them for up to a week longer.</li>
      </ul>
      <ConfirmButton
        label="Delete all sent calls"
        title="Delete every call sent with your key?"
        question="They can't be brought back. Imported calls stay."
        onConfirm={async () => {
          setDeleted((await callApp<{ deleted: number }>("/calls", "DELETE")).deleted);
          onDeleted();
        }}
      />
      <p role="status" className="mt-3 text-[14px] text-text/60 empty:hidden">
        {deleted !== null && `Deleted ${countText(deleted)} ${deleted === 1 ? "call" : "calls"}.`}
      </p>
    </Card>
  );
}

const WAYS = [
  { id: "prompt" as const, name: "Setup prompt", text: setupPrompt, note: "Paste it into Claude Code, Cursor or another coding agent, inside your project. It lists your LLM calls first, and changes nothing until you choose." },
  { id: "typescript" as const, name: "TypeScript", text: typescriptExample, note: "For your server. An agent's calls that share a run_id become one trace." },
  { id: "python" as const, name: "Python", text: pythonExample, note: "For your server. An agent's calls that share a run_id become one trace." },
  { id: "curl" as const, name: "Terminal", text: curlExample, note: "To try the key once. Calls with the same step are kept together as one job." },
];

function SendCard({ address }: { address: string }) {
  const [open, setOpen] = useState<(typeof WAYS)[number]["id"]>("prompt");
  const way = WAYS.find(({ id }) => id === open) ?? WAYS[0];
  const text = way.text(address);
  return (
    <Card title="2. Add it to your app" note={way.note} flush>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Tabs name="Way to connect" tabs={WAYS} open={open} onOpen={setOpen} />
        <CopyText key={open} text={text} />
      </div>
      <pre tabIndex={0} aria-label={way.name} className="max-h-96 overflow-auto border-t border-white/10 p-5 font-mono text-[13px] leading-6 break-words whitespace-pre-wrap text-text/80">
        {text}
      </pre>
    </Card>
  );
}

function CopyText({ text }: { text: string }) {
  const [isCopied, setIsCopied] = useState(false);
  return (
    <button type="button" className={BUTTON} onClick={() => navigator.clipboard.writeText(text).then(() => setIsCopied(true), () => setIsCopied(false))}>
      {isCopied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      <span aria-live="polite">{isCopied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function CopyButton({ text }: { text: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const Icon = isCopied ? Check : Copy;
  return (
    <button
      type="button"
      className={cn(QUIET_BUTTON, "size-9 bg-panel px-0")}
      aria-label={isCopied ? "Copied" : "Copy"}
      onClick={() => navigator.clipboard.writeText(text).then(() => setIsCopied(true), () => setIsCopied(false))}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
