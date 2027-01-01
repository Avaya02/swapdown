import { Heading, WRAP } from "./parts";
import { PixelArt } from "./PixelArt";
import { type PromptChoice, PromptBox } from "./PromptBox";
import { leavingScene } from "./scenes";

const PROMISES = [
  "The names and contact details we find are taken out before anything is saved.",
  "Your calls are deleted after 30 days, or sooner when you ask. Backups hold them up to a week longer.",
  "They are used for your own results, and for nobody else’s.",
];

export function Start({ choices, hasApp }: { choices: PromptChoice[]; hasApp: boolean }) {
  return (
    <section id="start" className="on-plum">
      <div className={`${WRAP} grid gap-x-20 gap-y-12 pt-24 lg:grid-cols-[1fr_1.25fr] lg:pt-32`}>
        <div>
          <Heading>Start with the calls you already make</Heading>
          <p className="mt-6 max-w-[30rem] text-[18px] leading-7 text-pretty text-text/90">
            Paste the prompt into your coding agent, inside your project. It lists the model calls it finds, adds one
            small helper, and commits nothing.
          </p>
          {hasApp && (
            <>
              <h3 className="mt-10 text-[17px] font-medium">What happens to the calls you send us</h3>
              <ul className="mt-3 max-w-[30rem] space-y-3 text-[17px] leading-7 text-pretty text-text/90">
                {PROMISES.map((promise) => (
                  <li key={promise}>{promise}</li>
                ))}
              </ul>
              <p className="mt-10 max-w-[30rem] text-[15px] leading-6 text-pretty text-text/80">
                Signing up is free. Comparing models is by invitation for now, because we pay for every answer.
              </p>
            </>
          )}
        </div>
        <PromptBox choices={choices} isLong />
      </div>
      <div className={`${WRAP} mt-20`}>
        <PixelArt picture={leavingScene()} label="Three small robots walk away, each with a letter." className="ml-auto" />
      </div>
    </section>
  );
}
