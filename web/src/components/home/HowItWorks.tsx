import { Answers } from "./Answers";
import { Heading, WRAP } from "./parts";
import { Steps } from "./Steps";

export function HowItWorks() {
  return (
    <section id="how" className="on-paper">
      <div className={`${WRAP} py-20 lg:py-28`}>
        <Heading lines={["Weighed on", "your own calls"]} />
        <Steps />
        <div className="mt-24 grid gap-x-6 gap-y-10 lg:mt-32 lg:grid-cols-3">
          <div>
            <Heading lines={["Then you get", "one answer"]} />
            <p className="mt-5 max-w-[20rem] text-[15px] leading-6 text-pretty text-text/80">
              One for each job, with its scores and monthly cost. It takes at least 100 questions.
            </p>
          </div>
          <div className="min-w-0 lg:col-span-2">
            <Answers />
          </div>
        </div>
      </div>
    </section>
  );
}
