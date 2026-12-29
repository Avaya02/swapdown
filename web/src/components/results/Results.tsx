import { pct } from "@/lib/format";
import { examplesText, trainingRun as run } from "@/lib/training";
import { LearningCurve } from "./LearningCurve";
import { Facts, Section } from "./parts";
import { ScoreChart } from "./ScoreChart";

/** The one job trained on real data: scores, learning, cost and limits. Every number is from training-run.json. */
export function Results() {
  const { student, big } = run.models;
  const [low, high] = run.gap_to_big_model.map((gap) => Math.abs(gap * 100).toFixed(1));
  return (
    <>
      <section>
        <h1 className="text-[34px] leading-tight font-medium tracking-[-0.025em] sm:text-[40px]">Brand sentiment, on real AI answers</h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-7 text-pretty text-text/60">
          A real product uses a big model to read what AI assistants say about a brand: what they praise, what they
          criticise, and the exact words. We trained a small open model to do the same job.
        </p>
        <p className="mt-10 flex flex-wrap items-baseline gap-x-5 text-[56px] leading-none font-medium tracking-[-0.04em] tabular-nums sm:text-[88px]">
          <span className="text-text/40">{pct(student.before!.score)}</span>
          <span aria-label="to" className="relative -top-[0.12em] text-[0.6em] text-text/40">
            →
          </span>
          <span>{pct(student.after.score)}</span>
        </p>
        <p className="mt-5 max-w-2xl text-[17px] leading-7 text-pretty text-text/60">
          The same 4B model, before and after training, on questions it never saw. The big model in use today scores{" "}
          <span className="text-text">{pct(big.after.score)}</span>.
        </p>
      </section>

      <Section
        title="Every model on the same exam"
        note="How much of the praise and how much of the criticism each model found and labelled correctly. The score is the average of the two."
      >
        <ScoreChart />
      </Section>

      <Section
        title="Watching it learn"
        note="The 4B model's error during training; lower is better. The error also fell on examples kept aside, so it was learning the job and not just memorising."
      >
        <LearningCurve training={run.training_loss} validation={run.validation_loss} epochs={2} />
      </Section>

      <Section title="How it was made">
        <Facts
          rows={[
            ["Real data in", `${examplesText(run.real_answers)} AI answers. Some mention several brands, which made ${examplesText(run.examples_labelled)} examples`],
            ["Labelled by", `An open-licence teacher, DeepSeek V4.1 Flash, for $${run.teacher_cost_usd.toFixed(2)}`],
            ["Passed the checks", `${examplesText(run.train_examples)} to train on, and ${run.validation_examples} kept aside to watch for memorising`],
            ["Training", `${run.training_minutes} minutes on one rented GPU`],
            ["GPU bill", `$${run.session_cost_usd.toFixed(2)} for the whole ${Math.round(run.session_minutes)}-minute session, with the exam taken before and after`],
            ["Exam", `${run.cases} cases from 3 questions kept out of training`],
          ]}
        />
      </Section>

      <Section title="What this does not prove">
        <ul className="max-w-2xl space-y-3 text-[15px] leading-6 text-pretty text-text/60">
          <li>
            The 4B model is level with the big model, not better. The true gap could be anywhere from {low} points behind
            to {high} points ahead.
          </li>
          <li>Claude wrote the exam&apos;s answer key, following the product&apos;s own rules. No person has checked all of it.</li>
          <li>
            The exam covers one brand and its competitors, and holds only {run.criticism} criticisms against {run.praise}{" "}
            pieces of praise.
          </li>
          <li>The big model was scored on answers it had already given, using the product&apos;s own prompt.</li>
          <li>We have not measured what the 4B model costs to run, so we make no claim that it is cheaper.</li>
        </ul>
        <p className="mt-6 max-w-2xl text-[15px] leading-6 text-pretty text-text/60">
          The answers belong to a company, so only the numbers are shown here.
        </p>
      </Section>
    </>
  );
}
