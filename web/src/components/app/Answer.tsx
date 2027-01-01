"use client";

import { useState, type ReactNode } from "react";
import { tidyJson } from "@/lib/app";
import { Card, Facts, Tabs } from "./parts";

type Json = string | number | boolean | null | Json[] | { [name: string]: Json };
type JsonObject = { [name: string]: Json };

const isObject = (value: Json): value is JsonObject => typeof value === "object" && value !== null && !Array.isArray(value);
const isPlain = (value: Json) => typeof value !== "object" || value === null;
const words = (name: string) => name.replaceAll("_", " ");
const plainText = (value: Json) => (value === null || value === "" ? "None" : String(value));

const PANE = "max-h-[70dvh] overflow-auto px-5 py-4";

/** A long text, such as what a model read. */
export function TextCard({ title, text, note }: { title: string; text: string; note?: string }) {
  return (
    <Card title={title} note={note} flush>
      <div tabIndex={0} role="region" aria-label={title} className={`${PANE} text-[14px] leading-6 break-words whitespace-pre-wrap text-text/85`}>
        {text}
      </div>
    </Card>
  );
}

/** What a model answered: JSON is laid out to be read, and the exact text is one click away. */
export function AnswerCard({ title, text, note }: { title: string; text: string; note?: string }) {
  const [view, setView] = useState<"readable" | "exact">("readable");
  const parsed = parse(text);
  if (parsed === undefined || isPlain(parsed)) return <TextCard title={title} text={text} note={note} />;
  const tabs = [
    { id: "readable" as const, name: "Readable" },
    { id: "exact" as const, name: "JSON" },
  ];
  return (
    <Card title={title} note={note} action={<Tabs name="View" tabs={tabs} open={view} onOpen={setView} />} flush>
      <div tabIndex={0} role="region" aria-label={title} className={PANE}>
        {view === "readable" ? <Value value={parsed} /> : <pre className="font-mono text-[12px] leading-5 whitespace-pre-wrap text-text/80">{tidyJson(text)}</pre>}
      </div>
    </Card>
  );
}

function parse(text: string): Json | undefined {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function Value({ value }: { value: Json }): ReactNode {
  if (Array.isArray(value)) return <List items={value} />;
  if (!isObject(value)) return <p className="text-[14px] leading-6">{plainText(value)}</p>;
  const entries = Object.entries(value);
  const plain = entries.filter(([, item]) => isPlain(item));
  const nested = entries.filter(([, item]) => !isPlain(item));
  return (
    <div className="space-y-6">
      {plain.length > 0 && <Facts rows={plain.map(([name, item]) => [capital(words(name)), plainText(item)])} />}
      {nested.map(([name, item]) => (
        <section key={name}>
          <h3 className="mb-2.5 text-[13px] font-medium text-text/60">{capital(words(name))}</h3>
          <Value value={item} />
        </section>
      ))}
    </div>
  );
}

function List({ items }: { items: Json[] }) {
  if (!items.length) return <p className="text-[14px] text-text/50">None</p>;
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={index} className="border-l border-white/15 pl-4 text-[14px] leading-6">
          {isObject(item) && Object.values(item).every(isPlain) ? <Entry item={item} /> : <Value value={item} />}
        </li>
      ))}
    </ul>
  );
}

// A number or a single word fits beside the name; anything longer is text to read.
const isShort = (value: Json) => !plainText(value).includes(" ") && plainText(value).length <= 24;

/** One small object in a list: its short values on one line, its long ones below. */
function Entry({ item }: { item: JsonObject }) {
  const [first, ...rest] = Object.entries(item);
  const short = rest.filter(([, value]) => isShort(value));
  const long = rest.filter(([, value]) => !isShort(value));
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-4">
        <span className="font-medium">{first && capital(plainText(first[1]))}</span>
        {short.map(([name, value]) => (
          <span key={name} className="text-[13px] text-text/60 tabular-nums">
            {words(name)}: <span className="text-text/85">{plainText(value)}</span>
          </span>
        ))}
      </p>
      {long.map(([name, value]) => (
        <p key={name} className="text-text/75">
          {plainText(value)}
        </p>
      ))}
    </>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
