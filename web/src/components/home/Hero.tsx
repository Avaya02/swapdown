import type { CSSProperties } from "react";
import { CopyPrompt } from "./CopyPrompt";
import { Fade } from "./Fade";
import { HomeHeader } from "./HomeHeader";
import { lettering } from "./lettering";
import { WRAP } from "./parts";
import { PixelArt } from "./PixelArt";
import { Weighing } from "./Weighing";
import { WEIGHING } from "./weighingScene";

export function Hero({ prompt, hasApp }: { prompt: string; hasApp: boolean }) {
  return (
    <section className="on-ground">
      <div className="sky">
        <HomeHeader hasApp={hasApp} />
        <div className={`${WRAP} relative z-10 pt-12 pb-10`}>
          <h1>
            <span className="sr-only">Big model. Small job.</span>
            <span aria-hidden className="lg:[--u:3.5px]">
              <PixelArt picture={lettering(["Big model.", "Small job."], 2)} label="" />
            </span>
          </h1>
          <p className="mt-5 text-[17px] leading-7 text-pretty text-text/85 sm:text-[20px]">
            Find out which of your LLM calls a cheaper model can handle.
          </p>
          <div className="mt-6 max-w-[30rem]">
            <CopyPrompt prompt={prompt} />
          </div>
        </div>
        <Scale />
      </div>
      <Fade colors={["deep", "ground", "dusk", "haze", "paper"]} />
    </section>
  );
}

/** The moving scale on its floor. On wide screens it rises beside the words, from the left edge of the page to the right one. */
function Scale() {
  const fromTheRight = WEIGHING.right - WEIGHING.post;
  return (
    <div
      className="overflow-hidden xl:-mt-16 xl:[--u:4px] [--at:57%] sm:[--at:50%] lg:[--at:calc(min(100%-2rem,50%+36rem)-var(--from-right)*var(--u))]"
      style={{ "--from-right": fromTheRight } as CSSProperties}
    >
      <Weighing label="Small robots step onto a pair of scales, one by one, opposite a big robot. One is too light and goes back. The next one balances the scales and takes its work to the app." />
      <div aria-hidden className="relative h-11 border-t-[length:var(--u)] border-line bg-deep text-[14px] text-text/75">
        <Caption at={WEIGHING.left} className="max-lg:hidden">Cheaper models</Caption>
        <Caption at={WEIGHING.big} className="-translate-x-1/2">Today’s model</Caption>
        <Caption at={WEIGHING.app} className="-translate-x-1/2 max-lg:hidden">Your app</Caption>
      </div>
    </div>
  );
}

/** A name under something in the picture. `at` is its column there. */
function Caption({ at, className, children }: { at: number; className: string; children: string }) {
  return (
    <span
      className={`absolute top-3 whitespace-nowrap ${className}`}
      style={{ left: `calc(var(--at) + ${at - WEIGHING.post} * var(--u))` }}
    >
      {children}
    </span>
  );
}
