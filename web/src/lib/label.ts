import type { Job, JobLabel, LabelOptions } from "./app";

const LABELS: Record<JobLabel["label"], string> = {
  "worth testing": "Worth testing",
  maybe: "Maybe worth testing",
  "keep the big model": "Keep the big model",
};

export const labelText = ({ label }: JobLabel) => LABELS[label];

/** Where a job without a label stands. */
export function statusText(job: Job, options: LabelOptions): string {
  if (options.reader === null) return "Not tested yet";
  return job.calls < options.min_calls ? "Too few calls yet" : "Not checked yet";
}
