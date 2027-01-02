import { Heading, WRAP } from "./parts";
import { type PromptChoice, PromptBox } from "./PromptBox";

export function Start({ choices, hasApp }: { choices: PromptChoice[]; hasApp: boolean }) {
  return (
    <section id="start" className="on-ground">
      <div className={WRAP}>
        <div className="grid gap-x-6 gap-y-10 border-t border-text/20 py-20 lg:grid-cols-3 lg:py-28">
          <Heading lines={["Start with", "one prompt"]} />
          <div className="min-w-0 lg:col-span-2">
            <PromptBox choices={choices} />
            {/* The Connect page says the rest, backups included, before anyone sends a call. */}
            {hasApp && (
              <p className="mt-8 max-w-[36rem] text-[15px] leading-6 text-pretty text-text/85">
                We take out the names and contact details we find, and delete your calls after 30 days. Signing up is
                free; comparing models is by invitation for now.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
