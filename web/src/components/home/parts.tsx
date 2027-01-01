import type { ReactNode } from "react";
import { PixelArt } from "./PixelArt";
import type { Picture } from "./pixels";

/** The width and side space that every part of the home page shares. */
export const WRAP = "mx-auto w-full max-w-[84rem] px-5 sm:px-8";

export const UNDERLINED = "underline decoration-1 underline-offset-4 transition-opacity hover:opacity-70";

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-display text-[42px] leading-[0.98] font-bold tracking-[-0.02em] text-balance text-figure sm:text-[60px]">
      {children}
    </h2>
  );
}

export type Scene = { title: string; text: string; picture: Picture; label: string };

type SceneSectionProps = { ground: "on-plum" | "on-cream"; title: string; text: string; scenes: Scene[] };

/** A title and three pictures that stand on one line, with their words under it. */
export function SceneSection({ ground, title, text, scenes }: SceneSectionProps) {
  return (
    <section className={ground}>
      <div className={`${WRAP} py-24 lg:py-32`}>
        <Heading>{title}</Heading>
        <p className="mt-6 max-w-[36rem] text-[18px] leading-7 text-pretty text-text/85">{text}</p>
        <ul className="mt-16 grid gap-y-16 lg:grid-cols-3">
          {scenes.map((scene) => (
            <li key={scene.title} className="md:max-lg:grid md:max-lg:grid-cols-[auto_1fr] md:max-lg:items-end md:max-lg:gap-x-10">
              <PixelArt picture={scene.picture} label={scene.label} />
              <div className="border-t-[length:var(--u)] border-lilac pt-6 md:max-lg:border-0 md:max-lg:pt-0 lg:pr-10">
                <h3 className="font-display text-[28px] leading-8 font-bold tracking-[-0.01em] text-figure">{scene.title}</h3>
                <p className="mt-3 max-w-[26rem] text-[17px] leading-7 text-pretty text-text/80">{scene.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
