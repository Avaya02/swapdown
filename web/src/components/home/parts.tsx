import type { ReactNode } from "react";

/** The width and side space that every part of the home page shares. */
export const WRAP = "mx-auto w-full max-w-[76rem] px-5 sm:px-8";

export const UNDERLINED = "underline decoration-1 underline-offset-4 transition-opacity hover:opacity-70";

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-display text-[38px] leading-none font-bold tracking-[-0.02em] text-balance text-figure sm:text-[52px]">
      {children}
    </h2>
  );
}
