import Link from "next/link";
import type { CSSProperties } from "react";
import { pct } from "@/lib/format";
import { trainingRun } from "@/lib/training";
import { HomeHeader } from "./HomeHeader";
import { UNDERLINED, WRAP } from "./parts";
import { PixelArt } from "./PixelArt";
import { type PromptChoice, PromptBox } from "./PromptBox";
import { HERO, heroScene } from "./scenes";

const { student, big } = trainingRun.models;

export function Hero({ choices, hasApp }: { choices: PromptChoice[]; hasApp: boolean }) {
  return (
    <section className="on-plum">
      <HomeHeader hasApp={hasApp} />
      <div className={`${WRAP} relative z-10 pt-8 sm:pt-11`}>
        <div className="max-w-[35rem] lg:max-w-[31rem] xl:max-w-[35rem]">
          <h1 className="font-display text-[clamp(3.5rem,17vw,6.5rem)] leading-[0.9] font-bold tracking-[-0.02em]">
            Big model.
            <br />
            Small job.
          </h1>
          <p className="mt-6 max-w-[33rem] text-[18px] leading-7 text-pretty text-text/90 sm:text-[20px] sm:leading-[30px]">
            Swapdown tests cheaper models on your app’s own LLM calls, and tells you when one can take over.
          </p>
          <div className="mt-7">
            <PromptBox choices={choices} />
          </div>
        </div>
      </div>
      <HeroScale />
    </section>
  );
}

/**
 * The scale, with the two real scores under its plates. `--at` is where its post stands.
 * On wide screens the negative margin lifts the picture up beside the words.
 */
function HeroScale() {
  return (
    <div
      className="overflow-hidden [--at:50%] lg:mt-[calc(6rem-var(--tall)*var(--u))] lg:[--at:calc(50%+16rem)] xl:[--at:calc(50%+17.5rem)]"
      style={{ "--tall": HERO.height } as CSSProperties}
    >
      <PixelArt
        picture={heroScene()}
        label="A pair of scales, level. A big robot stands on one plate and a small one on the other, and each holds the same letter."
        className="relative mt-10 lg:mt-0"
        style={{ left: `calc(var(--at) - ${HERO.post} * var(--u))` }}
      />
      <div className="relative border-t-[length:var(--u)] border-lilac bg-deep">
        <dl className="h-28 lg:h-32">
          <Score side={-1} score={big.after.score} name="today’s big model" />
          <Score side={1} score={student.after.score} name="small, trained for the job" isSmall />
        </dl>
        <div className={`${WRAP} pb-9 lg:absolute lg:inset-x-0 lg:top-0 lg:py-7`}>
          <p className="max-w-[28rem] text-[15px] leading-6 text-pretty text-text/85">
            One real job from a live product: how much each model got right, on {trainingRun.cases} questions the small
            one had never seen.{" "}
            <Link href="/results" className={`${UNDERLINED} whitespace-nowrap`}>
              How it was tested
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

type ScoreProps = { side: -1 | 1; score: number; name: string; isSmall?: boolean };

function Score({ side, score, name, isSmall = false }: ScoreProps) {
  return (
    <div
      className="absolute top-5 flex w-[calc(80*var(--u))] -translate-x-1/2 flex-col-reverse text-center"
      style={{ left: `calc(var(--at) + ${side * 42} * var(--u))` }}
    >
      <dt className="mx-auto mt-1 max-w-36 text-[14px] leading-5 text-balance text-text/85 sm:max-w-none sm:text-[15px]">{name}</dt>
      <dd className={`font-display text-[36px] leading-9 font-bold lining-nums ${isSmall ? "text-apricot" : ""}`}>{pct(score)}</dd>
    </div>
  );
}
