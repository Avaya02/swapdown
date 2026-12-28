// The second job's training run: numbers only. The file is written by a script outside this repo,
// because the text it was trained on belongs to a company.
import run from "./training-run.json";

export type ExamScore = { score: number; low: number; high: number; praise: number; criticism: number };

export type ModelKey = "student" | "small" | "big" | "teacher";

export const MODEL_NAMES: Record<ModelKey, string> = {
  student: "Our 4B model",
  small: "Our 2B model",
  big: "Big model in use today",
  teacher: "The teacher",
};

export const MODEL_ORDER: ModelKey[] = ["student", "small", "big", "teacher"];

type TrainingRun = Omit<typeof run, "models"> & { models: Record<ModelKey, { before?: ExamScore; after: ExamScore }> };

export const trainingRun: TrainingRun = run;

export const examplesText = (count: number) => count.toLocaleString("en-IN");
