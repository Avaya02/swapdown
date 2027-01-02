import { lettering } from "./lettering";
import { PixelArt } from "./PixelArt";

/** The width and side space that every part of the home page shares. */
export const WRAP = "mx-auto w-full max-w-[76rem] px-5 sm:px-8";

export const REPO_URL = "https://github.com/Avaya02/swapdown";

export const UNDERLINED = "underline decoration-1 underline-offset-4 transition-opacity hover:opacity-70";

/** A heading in our own letters, with the same words as real text for screen readers and search engines. */
export function Heading({ lines, as: Tag = "h2" }: { lines: string[]; as?: "h1" | "h2" }) {
  return (
    <Tag>
      <span className="sr-only">{lines.join(" ")}</span>
      <span aria-hidden className="[--u:1.5px] max-[359px]:[--u:1.25px] xl:[--u:2px]">
        <PixelArt picture={lettering(lines)} label="" />
      </span>
    </Tag>
  );
}
