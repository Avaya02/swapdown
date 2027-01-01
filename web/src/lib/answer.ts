import type { Comparison, ResultRow } from "./app";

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
    "train one": "No cheaper model is good enough yet. Training one may help.",
    stay: `Stay with ${today?.label ?? "today's model"}`,
    "not enough evidence": "Not enough tests for an answer yet",
  };
  return { headline: headlines[verdict.choice], today, pick };
}

/** How many times lower the pick's list price is, by the smaller of its two savings. Null when a price is unknown. */
export function timesCheaper(today: ResultRow, pick: ResultRow): number | null {
  if (!today.input_usd_per_million || !today.output_usd_per_million || !pick.input_usd_per_million || !pick.output_usd_per_million) return null;
  const times = Math.min(today.input_usd_per_million / pick.input_usd_per_million, today.output_usd_per_million / pick.output_usd_per_million);
  return times > 1 ? Math.floor(times * 10) / 10 : null;
}
