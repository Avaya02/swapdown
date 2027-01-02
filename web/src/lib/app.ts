"use client";

import { useEffect, useState } from "react";
import { dollars, seconds } from "./format";

// Shapes returned by the hosted app's API (src/swapdown/hosted/schemas.py and exam_schemas.py).
// null in a measurement means nobody measured it, which is not zero.

export type Account = { email: string; workspace_id: string; workspace_name: string; has_password: boolean };

/** A model's guess from a few calls: is a cheaper model worth testing on this job? */
export type JobLabel = {
  label: "worth testing" | "maybe" | "keep the big model";
  what_it_does: string;
  reason: string;
  how_to_check: string;
  read_by: string;
  calls_read: number;
  labelled_at: string;
};

/** reader is who would read the calls, or null when this server can't check jobs. */
export type LabelOptions = { reader: string | null; min_calls: number; samples: number };

export type Job = {
  id: string;
  name: string;
  description: string;
  calls: number;
  train_examples: number;
  validation_examples: number;
  training_runs: number;
  exam_cases: number;
  label: JobLabel | null;
};

export type TraceSummary = {
  id: string;
  started_at: string;
  calls: number;
  models: string[];
  jobs: string[];
  latency_ms: number | null;
  cost_usd: number | null;
  preview: string;
};

export type TracePage = {
  totals: {
    traces: number;
    calls: number;
    mean_latency_ms: number | null;
    timed_calls: number;
    cost_usd: number | null;
    priced_calls: number;
  };
  traces: TraceSummary[];
  models: { model: string; calls: number }[];
};

export type Call = {
  id: string;
  called_at: string;
  source: "imported" | "received";
  job_name: string | null;
  model: string;
  trace_id: string;
  run_id: string | null;
  input: string;
  output: string;
  latency_ms: number | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cost_usd: number | null;
  metadata: Record<string, string>;
};

export type Split = "train" | "validation";

export type ExamplePage = { total: number; examples: { id: string; position: number; preview: string }[] };

export type Example = { messages: { role: "system" | "user" | "assistant"; content: string }[] };

export type Score = {
  label: string;
  kind: "current" | "ready_made" | "trained";
  score: number;
  low: number;
  high: number;
  gap_low: number | null;
  gap_high: number | null;
  measures: Record<string, number>;
  input_usd_per_million: number | null;
  output_usd_per_million: number | null;
  mean_latency_ms: number | null;
  cost_per_thousand: number | null;
  // True when it was worked out from the list price, because nobody measured it.
  cost_is_estimated: boolean;
  note: string;
};

export type TrainingRun = {
  name: string;
  created_at: string;
  base_model: string;
  train_examples: number;
  validation_examples: number;
  settings: Record<string, string | number>;
  points: Record<string, number>[];
  minutes: number;
  cost_usd: number;
  session_minutes: number | null;
  session_cost_usd: number | null;
  before: Score | null;
  after: Score | null;
};

export type ResultRow = Score & {
  before_training: boolean;
  close_enough: boolean | null;
};

export type Comparison = {
  exam_id: string;
  description: string;
  limits: string[];
  locked_at: string;
  // The model that marked the answers, or "" when an answer key did.
  graded_by: string;
  cases: number;
  max_score_drop: number;
  calls_per_month: number | null;
  gpu_usd_per_month: number;
  verdict: { choice: "switch now" | "train one" | "stay" | "not enough evidence"; label: string | null; reason: string };
  results: ResultRow[];
};

export type CaseSummary = { id: string; position: number; preview: string };

export type CaseDetail = {
  input: string;
  answer_key: unknown;
  answers: { label: string; output: string; latency_ms: number | null; cost_usd: number | null; is_right: boolean | null; why: string }[];
};

/** What comparing models on a job would send, to whom and for how much, and how the newest comparison is going. */
export type CompareOptions = {
  is_open: boolean;
  is_free: boolean;
  free_problem: string;
  todays_model: string | null;
  usable_calls: number;
  min_calls: number;
  questions: number;
  candidates: string[];
  grader: string;
  estimate_usd: number;
  newest_run: {
    state: "running" | "done" | "failed";
    problem: string;
    questions: number;
    answered: number;
    cost_usd: number;
    started_at: string;
  } | null;
};

export type ConnectInfo = {
  address: string;
  key: { last_four: string; created_at: string; last_used_at: string | null } | null;
  last_call_at: string | null;
  keep_days: number;
};

export type ApiState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "empty" }
  | { status: "error"; message: string };

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const LOGIN_PAGE = "/login";
const FIRST_PAGE = "/app";

/** The page someone wanted before they had to log in. Only the app's own pages, so a link can't lead elsewhere. */
export function pageAfterLogin(): string {
  const wanted = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/app(\/[a-z-]+)?$/.test(wanted) ? wanted : FIRST_PAGE;
}

const NO_ANSWER = "The app's server did not answer. Try again in a minute.";

function askToLogIn() {
  const { pathname } = window.location;
  if (pathname !== LOGIN_PAGE) window.location.replace(`${LOGIN_PAGE}?next=${pathname}`);
}

/** Call the app's API on this same site, so the login cookie goes along by itself. */
export async function callApp<T>(path: string, method: "GET" | "POST" | "DELETE" = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/app-api${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401) askToLogIn();
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    const fallback = response.status === 422 ? "Something you typed is not valid. Check it and try again." : NO_ANSWER;
    // "Not Found" is the server's word for an address it doesn't have, as in the minutes after an update.
    const isSaid = typeof detail?.detail === "string" && detail.detail !== "Not Found";
    const message = isSaid ? detail.detail : fallback;
    throw new ApiError(message, response.status);
  }
  return (response.status === 204 ? null : await response.json()) as T;
}

/** Load one address, again whenever it or the version changes. Something that is not there becomes "empty". Null loads nothing yet. */
export function useApp<T>(path: string | null, version = 0): ApiState<T> {
  const [loaded, setLoaded] = useState<{ path: string; state: ApiState<T> } | null>(null);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    const finish = (state: ApiState<T>) => {
      if (!cancelled) setLoaded({ path, state });
    };
    callApp<T>(path)
      .then((data) => finish({ status: "ready", data }))
      .catch((error: Error) => {
        const isMissing = error instanceof ApiError && error.status === 404 && error.message !== NO_ANSWER;
        finish(isMissing ? { status: "empty" } : { status: "error", message: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  return loaded?.path === path ? loaded.state : { status: "loading" };
}

export const NOT_MEASURED = "not measured";

export const speedText = (ms: number | null) => (ms === null ? NOT_MEASURED : seconds(ms));

export const tokensText = (count: number | null) => (count === null ? NOT_MEASURED : countText(count));

export const costText = (usd: number | null) => (usd === null ? NOT_MEASURED : dollars(usd));

export const dateTimeText = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export const countText = (count: number) => count.toLocaleString("en-IN");

export const pointsText = (share: number) => `${share > 0 ? "+" : ""}${(share * 100).toFixed(1)}`;

/** Indent an answer that is JSON. Anything else is shown exactly as the model wrote it. */
export function tidyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
