import { CopyPrompt } from "./CopyPrompt";
import { headline } from "./headline";
import { HomeHeader } from "./HomeHeader";
import { WRAP } from "./parts";
import { PixelArt } from "./PixelArt";
import { Weighing } from "./Weighing";

export function Hero({ prompt, hasApp }: { prompt: string; hasApp: boolean }) {
  return (
    <section className="on-ground sky">
      <HomeHeader hasApp={hasApp} />
      {/* Above the picture, whose see-through corner would otherwise cover the copy button. */}
      <div className={`${WRAP} relative z-10 pt-8 pb-12`}>
        <h1>
          <span className="sr-only">Big model. Small job.</span>
          <span aria-hidden>
            <PixelArt picture={headline(["Big model.", "Small job."])} label="" />
          </span>
        </h1>
        <p className="mt-6 text-[19px] leading-7 text-pretty sm:text-[22px] sm:leading-8">
          Find out which of your LLM calls a cheaper model can handle.
        </p>
        <div className="mt-7 max-w-[34rem]">
          <CopyPrompt prompt={prompt} />
        </div>
      </div>
      {/* On wide screens the scale rises beside the words, and the shelf stands under their left edge. */}
      <div className="overflow-hidden [--at:57%] sm:[--at:50%] lg:[--at:calc(max(2rem,50%-36rem)+190*var(--u))] xl:-mt-28">
        <Weighing label="Small robots step onto a pair of scales, one by one, opposite a big robot. One is too light and goes back. The next one balances the scales and takes its work to the app." />
        <Floor />
      </div>
    </section>
  );
}

/** Names what stands above it. Only wide screens fit all three names. */
function Floor() {
  return (
    <div aria-hidden className="relative h-14 border-t-[length:var(--u)] border-line bg-deep text-[15px] text-text/85">
      <Caption at={-176} className="max-lg:hidden">Cheaper models</Caption>
      <Caption at={34}>Today’s model</Caption>
      <Caption at={84} className="max-lg:hidden">Your app</Caption>
    </div>
  );
}

function Caption({ at, className = "", children }: { at: number; className?: string; children: string }) {
  return (
    <span className={`absolute top-3.5 -translate-x-1/2 whitespace-nowrap ${className}`} style={{ left: `calc(var(--at) + ${at} * var(--u))` }}>
      {children}
    </span>
  );
}
