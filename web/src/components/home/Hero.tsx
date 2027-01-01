import { HomeHeader } from "./HomeHeader";
import { WRAP } from "./parts";
import { type PromptChoice, PromptBox } from "./PromptBox";
import { Weighing } from "./Weighing";

export function Hero({ choices, hasApp }: { choices: PromptChoice[]; hasApp: boolean }) {
  return (
    <section className="on-ground sky">
      <HomeHeader hasApp={hasApp} />
      <div className={`${WRAP} flex flex-col items-center pt-8 pb-10 text-center`}>
        <h1 className="font-display text-[clamp(3.25rem,15vw,5.75rem)] leading-[0.92] font-bold tracking-[-0.02em]">
          Big model. <br className="lg:hidden" />
          Small job.
        </h1>
        <p className="mt-5 max-w-[36rem] text-[18px] leading-7 text-balance text-text/90 sm:text-[20px] sm:leading-[30px]">
          Swapdown tests cheaper models on your app’s own LLM calls, and tells you when one can take over.
        </p>
        <div className="mt-7 w-full max-w-[38rem]">
          <PromptBox choices={choices} />
        </div>
      </div>
      <div className="overflow-hidden [--at:50%]">
        <Weighing label="Small robots step onto a pair of scales, one by one, opposite a big robot. One is too light and goes back. The next one balances the scales and takes its work to the app." />
        <Floor />
      </div>
    </section>
  );
}

/** What stands above it: the shelf, the scale and the app. Only wide screens fit all three names. */
function Floor() {
  return (
    <div aria-hidden className="relative h-16 border-t-[length:var(--u)] border-line bg-deep text-[15px] text-text/85">
      <Caption at={-126} className="max-lg:hidden">Cheaper models</Caption>
      <Caption at={0}>Weighed against today’s model</Caption>
      <Caption at={126} className="max-lg:hidden">Your app</Caption>
    </div>
  );
}

function Caption({ at, className = "", children }: { at: number; className?: string; children: string }) {
  return (
    <span className={`absolute top-4 -translate-x-1/2 whitespace-nowrap ${className}`} style={{ left: `calc(50% + ${at} * var(--u))` }}>
      {children}
    </span>
  );
}
