import { Heading, WRAP } from "./parts";
import { PixelArt } from "./PixelArt";
import { copyScene, examScene, markScene } from "./scenes";

const STEPS = [
  {
    title: "Your app sends a copy",
    text: "It keeps calling its own model. We get a copy after each answer, so your app never waits for us.",
    picture: copyScene(),
    label: "An app sends a letter to a big robot, and a copy of it drops into a tray with the Swapdown logo.",
  },
  {
    title: "Cheaper models try the job",
    text: "Each one answers up to 120 of your real calls, with the names and contact details we find taken out.",
    picture: examScene(),
    label: "Five small robots, each holding the same letter.",
  },
  {
    title: "The answers are marked blind",
    text: "Another model marks them without knowing who wrote which. You can read them all, side by side.",
    picture: markScene(),
    label: "A robot with a blindfold and a pencil, next to three marked papers: two right, one wrong.",
  },
];

const ANSWERS = [
  { title: "Switch now", text: "A cheaper model you can use today keeps up with your big one." },
  { title: "Train one", text: "Nothing ready-made keeps up, but your bill is big enough to train a small model of your own." },
  { title: "Stay", text: "The big model is worth its price on this job, and we say so." },
];

export function HowItWorks() {
  return (
    <section className="on-paper">
      <div className={`${WRAP} py-20 lg:py-28`}>
        <Heading>Weighed on your own calls</Heading>
        <ol className="mt-12 grid xl:[--u:3px] gap-x-6 gap-y-12 lg:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.title} className="md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-center md:max-lg:gap-x-10">
              <div className="on-ground flex justify-center overflow-hidden pt-12">
                <PixelArt picture={step.picture} label={step.label} className="shrink-0" />
              </div>
              <div className="pt-6 md:max-lg:pt-0">
                <h3 className="text-[19px] leading-7 font-medium">{step.title}</h3>
                <p className="mt-1.5 max-w-[24rem] text-[16px] leading-6 text-pretty text-text/75">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-24 grid gap-x-6 gap-y-10 lg:mt-32 lg:grid-cols-3">
          <div>
            <Heading>Then you get one answer</Heading>
            <p className="mt-5 max-w-[22rem] text-[16px] leading-6 text-pretty text-text/75">
              One for each job, with the scores and the monthly cost behind it. Under 100 questions, you see the scores but no answer.
            </p>
          </div>
          <dl className="lg:col-span-2">
            {ANSWERS.map((answer) => (
              <div key={answer.title} className="grid gap-x-6 gap-y-1 border-t border-text/15 py-6 last:border-b sm:grid-cols-[12rem_1fr] sm:items-baseline">
                <dt className="font-display text-[28px] leading-8 font-bold tracking-[-0.01em] text-figure">{answer.title}</dt>
                <dd className="text-[17px] leading-7 text-pretty">{answer.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
