"use client";

import { useState } from "react";
import { callApp, countText, useApp, type ConnectInfo } from "@/lib/app";
import { shortDate } from "@/lib/console";
import { Facts, Section, Text } from "../console/parts";
import { BUTTON, DeleteButton, Loaded, PageTitle } from "./parts";

export function Connect() {
  const state = useApp<ConnectInfo>("/connect");
  return (
    <>
      <PageTitle title="Connect">
        Send a copy of each model call after your app has its answer. Your app keeps calling its model as before, so if
        Swapdown is down, only the copies stop.
      </PageTitle>
      <Loaded state={state} empty="Nothing here yet.">
        {(info) => <Key info={info} />}
      </Loaded>
    </>
  );
}

function Key({ info }: { info: ConnectInfo }) {
  const [newKey, setNewKey] = useState("");
  const [problem, setProblem] = useState("");
  const hasKey = info.key !== null || newKey !== "";

  async function makeKey() {
    if (hasKey && !window.confirm("The key in use now will stop working at once. Make a new one?")) return;
    try {
      setProblem("");
      setNewKey((await callApp<{ key: string }>("/key", "POST")).key);
    } catch (error) {
      setProblem((error as Error).message);
    }
  }

  return (
    <>
      <Section title="Your key">
        {newKey ? (
          <div className="rounded-2xl border border-white/10 bg-panel p-6">
            <p className="text-[15px]">Copy this key now. It will not be shown again.</p>
            <code className="mt-3 block font-mono text-[14px] break-all">{newKey}</code>
          </div>
        ) : (
          <Facts
            rows={
              info.key
                ? [
                    ["Key", `Ends in ${info.key.last_four}`],
                    ["Made on", shortDate(info.key.created_at)],
                    ["Last used", info.key.last_used_at ? shortDate(info.key.last_used_at) : "Never"],
                  ]
                : [["Key", "None yet"]]
            }
          />
        )}
        <button type="button" onClick={makeKey} className={`mt-5 ${BUTTON}`}>
          {hasKey ? "Replace the key" : "Make a key"}
        </button>
        <p role="alert" className="mt-3 text-[15px] text-amber-400">
          {problem}
        </p>
      </Section>
      <Section
        title="What we keep"
        note={`Before a call is saved, our own server removes emails, phone, card and bank numbers, Aadhaar, PAN, API keys, passwords and people's full names. It can miss some, so leave out what you can. Calls sent with your key are deleted after ${info.keep_days} days. Backups hold them for up to a week longer.`}
      >
        <DeletePart />
      </Section>
      <Section
        title="Send a call"
        note='"step" is the name of the job; calls with the same step are kept together. Leave out anything you did not measure. Sending the same trace_id twice saves it once.'
      >
        <div className="grid gap-6 xl:grid-cols-2">
          <Text title="From a terminal" text={curlExample(info.address)} />
          <Text title="From TypeScript" text={typescriptExample(info.address)} />
        </div>
      </Section>
    </>
  );
}

function DeletePart() {
  const [deleted, setDeleted] = useState<number | null>(null);
  return (
    <>
      <DeleteButton
        label="Delete every call sent with your key"
        question="Delete every call sent with your key? They can't be brought back. Imported calls stay."
        onDelete={async () => setDeleted((await callApp<{ deleted: number }>("/calls", "DELETE")).deleted)}
      />
      {deleted !== null && <p className="text-[15px] text-text/60">Deleted {countText(deleted)} calls.</p>}
    </>
  );
}

function curlExample(address: string): string {
  return `curl ${address} \\
  -H "Authorization: Bearer $SWAPDOWN_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "step": "Sort tickets",
    "model": "my-big-model",
    "input": "I was charged twice",
    "output": "billing",
    "latency_ms": 900
  }'`;
}

function typescriptExample(address: string): string {
  return `// Not awaited: your user never waits for the copy.
fetch("${address}", {
  method: "POST",
  headers: {
    authorization: \`Bearer \${process.env.SWAPDOWN_KEY}\`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    trace_id: reply.id,
    step: "Sort tickets",
    model: reply.model,
    messages,
    output: reply.choices[0].message.content,
  }),
}).catch(() => {});`;
}
