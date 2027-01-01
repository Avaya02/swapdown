import { Heading, WRAP } from "./parts";
import { type PromptChoice, PromptBox } from "./PromptBox";

const PROMISES = [
  "The names and contact details we find are taken out before anything is saved.",
  "Your calls are deleted after 30 days, or sooner when you ask. Backups hold them up to a week longer.",
  "They are used for your own results, and for nobody else’s.",
];

export function Start({ choices, hasApp }: { choices: PromptChoice[]; hasApp: boolean }) {
  return (
    <section id="start" className="on-ground">
      <div className={WRAP}>
        <div className="grid gap-x-6 gap-y-10 border-t border-text/20 py-20 lg:grid-cols-3 lg:py-28">
          <div>
            <Heading lines={["Start with", "one prompt"]} />
            <p className="mt-5 max-w-[22rem] text-[15px] leading-6 text-pretty text-text/85">
              Your coding agent lists the model calls it finds, adds one small helper, and commits nothing.
            </p>
          </div>
          <div className="min-w-0 lg:col-span-2">
            <PromptBox choices={choices} />
            {hasApp && (
              <>
                <h3 className="mt-14 text-[16px] font-medium">What happens to the calls you send us</h3>
                <ul className="mt-4 grid gap-x-8 gap-y-4 text-[15px] leading-6 text-pretty text-text/85 sm:grid-cols-3">
                  {PROMISES.map((promise) => (
                    <li key={promise}>{promise}</li>
                  ))}
                </ul>
                <p className="mt-8 text-[15px] leading-6 text-pretty text-text/85">
                  Signing up is free. Comparing models is by invitation for now, because we pay for every answer.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
