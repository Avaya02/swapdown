import Link from "next/link";
import { pct } from "@/lib/format";
import { trainingRun } from "@/lib/training";
import { Heading, UNDERLINED, WRAP } from "./parts";

const { student, big, teacher } = trainingRun.models;

/** The one job measured so far, with the same three numbers as /results. */
export function RealResult() {
  return (
    <section className="on-ground">
      <div className={`${WRAP} grid gap-x-6 gap-y-12 py-20 lg:grid-cols-3 lg:py-28`}>
        <div>
          <Heading>One job from a live product</Heading>
          <p className="mt-5 max-w-[22rem] text-[16px] leading-6 text-pretty text-text/85">
            It finds the praise and the criticism in what AI assistants say about a brand. The ready-made model kept up
            without any training, so our answer was: switch now.
          </p>
        </div>
        <div className="lg:col-span-2">
          <ul className="space-y-7">
            <Bar name="The big model in use today" score={big.after.score} />
            <Bar name="Ready-made: DeepSeek V4.1 Flash" score={teacher.after.score} />
            <Bar name="A small model we trained for the job" score={student.after.score} before={student.before!.score} />
          </ul>
          <p className="mt-8 max-w-[40rem] text-[15px] leading-6 text-pretty text-text/85">
            Praise and criticism found and labelled correctly, on {trainingRun.cases} questions. The three scores are too
            close to rank, and we have not measured what the small one costs to run.{" "}
            <Link href="/results" className={`${UNDERLINED} whitespace-nowrap`}>
              How it was tested
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/** One score from 0 to 100%. With `before`, it is the small model, and the gap is where it started. */
function Bar({ name, score, before }: { name: string; score: number; before?: number }) {
  return (
    <li>
      <p className="flex items-baseline justify-between gap-6">
        <span className="text-[17px] leading-6 text-pretty">
          {name}
          {before && <span className="text-text/80">, up from {pct(before)}</span>}
        </span>
        <span className="font-display text-[28px] leading-8 font-bold lining-nums">{pct(score)}</span>
      </p>
      <div aria-hidden className="mt-2 flex h-4 bg-deep">
        {before && <span className="border-r-4 border-deep bg-small" style={{ width: pct(before) }} />}
        <span className={before ? "bg-small" : "bg-figure"} style={{ width: pct(score - (before ?? 0)) }} />
      </div>
    </li>
  );
}
