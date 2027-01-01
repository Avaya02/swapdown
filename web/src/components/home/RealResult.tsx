import Link from "next/link";
import { pct } from "@/lib/format";
import { trainingRun } from "@/lib/training";
import { Heading, UNDERLINED, WRAP } from "./parts";

const { student, big, teacher } = trainingRun.models;

/** The one job measured so far, with the same three numbers as /results. */
export function RealResult() {
  return (
    <section className="on-cream">
      <div className={`${WRAP} grid gap-x-20 gap-y-14 py-24 lg:grid-cols-[1fr_1.25fr] lg:py-32`}>
        <div>
          <Heading>One job from a live product</Heading>
          <p className="mt-6 max-w-[30rem] text-[18px] leading-7 text-pretty text-text/80">
            It pays a big model to read what AI assistants say about a brand, and to list the praise and the criticism.
            Two other models answered the same {trainingRun.cases} questions.
          </p>
          <p className="mt-4 max-w-[30rem] text-[18px] leading-7 text-pretty text-text/80">
            The ready-made one kept up without any training, so our answer was: switch now.
          </p>
        </div>
        <div>
          <p className="mb-7 text-[15px] leading-6 text-text/80">How much of the praise and criticism each one found and labelled correctly</p>
          <ul className="space-y-9">
            <Bar name="The big model in use today" score={big.after.score} />
            <Bar name="A ready-made open model, DeepSeek V4.1 Flash" score={teacher.after.score} />
            <Bar name="A small open model we trained for the job" score={student.after.score} before={student.before!.score} />
          </ul>
          <p className="mt-9 max-w-[36rem] text-[15px] leading-6 text-pretty text-text/80">
            The three scores are too close to rank. We have not measured what the small one costs to run.{" "}
            <Link href="/results" className={`${UNDERLINED} whitespace-nowrap`}>
              What this test can’t prove
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/** One score from 0 to 100%. With `before`, it is the small model, and the paler part is where it started. */
function Bar({ name, score, before }: { name: string; score: number; before?: number }) {
  return (
    <li>
      <p className="flex items-baseline justify-between gap-6">
        <span className="text-[16px] leading-6 text-pretty">{name}</span>
        <span className="font-display text-[30px] leading-8 font-bold text-figure lining-nums">{pct(score)}</span>
      </p>
      <div aria-hidden className="mt-2 flex h-8 bg-figure/12">
        {before && <span className="bg-apricot/45" style={{ width: pct(before) }} />}
        <span className={before ? "bg-apricot" : "bg-figure"} style={{ width: pct(score - (before ?? 0)) }} />
      </div>
      {before && <p className="mt-2 text-[14px] leading-5 text-text/80">It started at {pct(before)}, before training.</p>}
    </li>
  );
}
