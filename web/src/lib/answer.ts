import { NOT_MEASURED, type Comparison, type ResultRow } from "./app";
import { cents } from "./format";

export type Answer = {
  headline: string;
  today: ResultRow | undefined;
  // The model the answer is about, or else the best one tried. Undefined when only today's model was tested.
  pick: ResultRow | undefined;
};

/** The answer for one job in one sentence, with the two models it is about. */
export function answerFor({ verdict, results }: Comparison): Answer {
  const today = results.find((row) => row.kind === "current");
  const others = results.filter((row) => row.kind !== "current").toSorted((one, other) => other.score - one.score);
  const pick = others.find((row) => row.label === verdict.label) ?? others[0];
  const headlines: Record<Comparison["verdict"]["choice"], string> = {
    "switch now": `You can switch to ${verdict.label}`,
    "train one": "No ready-made model is good enough. Train one.",
    stay: `Stay with ${today?.label ?? "today's model"}`,
    "not enough evidence": "Not enough tests for an answer yet",
  };
  return { headline: headlines[verdict.choice], today, pick };
}

/** What a model costs for 1,000 calls. "About" marks a number worked out from a list price. */
export function costPerThousandText(row: ResultRow): string {
  if (row.cost_per_thousand === null) return NOT_MEASURED;
  return `${row.cost_is_estimated ? "about " : ""}${cents(row.cost_per_thousand)}`;
}
