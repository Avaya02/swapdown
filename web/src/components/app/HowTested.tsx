import type { Comparison } from "@/lib/app";
import { shortDate } from "@/lib/format";
import { GapChart } from "./GapChart";
import { Card } from "./parts";
import { ResultTable } from "./ResultTable";

/** The proof behind the answer: the test, its limits, every model, and the rule that decides. */
export function HowTested({ comparison }: { comparison: Comparison }) {
  const { results, limits, cases, max_score_drop: maxDrop } = comparison;
  const allowed = (maxDrop * 100).toFixed(0);
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="The test">
          <p className="text-[14px] leading-6 text-pretty text-text/75">
            Every model answered the same {cases} questions, fixed on {shortDate(comparison.locked_at)}. {comparison.description}
          </p>
          <p className="mt-4 text-[14px] leading-6 text-pretty text-text/75">
            The rule: a cheaper model can take over if, even at the bad end of its likely range, it is at most {allowed} points behind
            today&apos;s model, and costs less. If none can, train one, but only when a GPU for it costs less each month than today&apos;s model.
            Otherwise, stay.
          </p>
        </Card>
        <Card title="What this test can't prove">
          <ul className="list-disc space-y-1.5 pl-4 text-[14px] leading-6 text-pretty text-text/75 marker:text-text/40">
            {limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </Card>
      </div>
      <Card title="Every model" flush>
        <ResultTable results={results} />
      </Card>
      <Card
        title="How far each one is from today's model"
        note={`In points of score. The dot is what we measured, and the line is where the true gap likely lies. A model is close enough when its whole line is right of -${allowed}.`}
      >
        <GapChart results={results} maxDrop={maxDrop} />
      </Card>
    </div>
  );
}
