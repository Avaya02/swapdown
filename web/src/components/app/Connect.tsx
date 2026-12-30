"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { callApp, countText, useApp, type ConnectInfo } from "@/lib/app";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "./ConfirmButton";
import { BUTTON, Card, Facts, Loaded, PageTitle, QUIET_BUTTON, Tabs } from "./parts";
import { curlExample, typescriptExample } from "./sendExamples";

export function Connect() {
  const state = useApp<ConnectInfo>("/connect");
  return (
    <>
      <PageTitle title="Connect">
        Send a copy of each model call after your app has its answer. Your app keeps calling its model as before, so if Swapdown is down,
        only the copies stop.
      </PageTitle>
      <Loaded state={state} empty="Nothing here yet">
        {(info) => (
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <div className="grid min-w-0 gap-6">
              <KeyCard info={info} />
              <KeepCard days={info.keep_days} />
            </div>
            <SendCard address={info.address} />
          </div>
        )}
      </Loaded>
    </>
  );
}

function KeyCard({ info }: { info: ConnectInfo }) {
  const [newKey, setNewKey] = useState("");
  const [problem, setProblem] = useState("");

  const makeKey = async () => setNewKey((await callApp<{ key: string }>("/key", "POST")).key);

  return (
    <Card title="Your key" note="It lets your app send calls here. It can't read anything.">
      {newKey ? (
        <div>
          <p className="text-[14px]">Copy this key now. It will not be shown again.</p>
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

function KeepCard({ days }: { days: number }) {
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
        onConfirm={async () => setDeleted((await callApp<{ deleted: number }>("/calls", "DELETE")).deleted)}
      />
      <p role="status" className="mt-3 text-[14px] text-text/60 empty:hidden">
        {deleted !== null && `Deleted ${countText(deleted)} ${deleted === 1 ? "call" : "calls"}.`}
      </p>
    </Card>
  );
}

const LANGUAGES = {
  curl: { name: "Terminal", example: curlExample },
  typescript: { name: "TypeScript", example: typescriptExample },
};

function SendCard({ address }: { address: string }) {
  const [open, setOpen] = useState<keyof typeof LANGUAGES>("curl");
  const code = LANGUAGES[open].example(address);
  const tabs = [
    { id: "curl" as const, name: LANGUAGES.curl.name },
    { id: "typescript" as const, name: LANGUAGES.typescript.name },
  ];
  return (
    <Card title="Send a call" action={<Tabs name="Language" tabs={tabs} open={open} onOpen={setOpen} />} flush>
      <div className="relative">
        <pre tabIndex={0} aria-label="Example" className="overflow-x-auto p-5 pr-16 font-mono text-[13px] leading-6 text-text/85">
          {code}
        </pre>
        <div className="absolute top-3 right-3">
          <CopyButton key={open} text={code} />
        </div>
      </div>
      <p className="border-t border-white/10 px-5 py-4 text-[13px] leading-5 text-pretty text-text/60">
        &quot;step&quot; is the name of the job; calls with the same step are kept together. Leave out anything you did not measure. Sending
        the same trace_id twice saves it once.
      </p>
    </Card>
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
