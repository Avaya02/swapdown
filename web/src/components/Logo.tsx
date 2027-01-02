type LogoProps = { className?: string };

/** The letters of the name, drawn 14 tall with a line of 2, so at full size every edge meets a pixel. */
const LETTERS = {
  s: { width: 10, path: "M9.5 1H3.5Q1 1 1 3.5V4.5Q1 7 3.5 7H6.5Q9 7 9 9.5V10.5Q9 13 6.5 13H.5" },
  w: { width: 14, path: "M1 0V10.5Q1 13 3.5 13H10.5Q13 13 13 10.5V0M7 3V13" },
  a: { width: 10, path: "M1.5 1H6.5Q9 1 9 3.5V14M9 13H3.5Q1 13 1 10.5V9.5Q1 7 3.5 7H9" },
  p: { width: 10, path: "M1 19V3.5Q1 1 3.5 1H6.5Q9 1 9 3.5V10.5Q9 13 6.5 13H1" },
  d: { width: 10, path: "M9 -5V10.5Q9 13 6.5 13H3.5Q1 13 1 10.5V3.5Q1 1 3.5 1H9" },
  o: { width: 10, path: "M3.5 1H6.5Q9 1 9 3.5V10.5Q9 13 6.5 13H3.5Q1 13 1 10.5V3.5Q1 1 3.5 1Z" },
  n: { width: 10, path: "M1 14V3.5Q1 1 3.5 1H6.5Q9 1 9 3.5V14" },
};
const NAME = ["s", "w", "a", "p", "d", "o", "w", "n"] as const;
const GAP = 2; // between two letters
const NAME_START = 22; // after the two blocks
const WIDTH = NAME_START + NAME.reduce((sum, letter) => sum + LETTERS[letter].width + GAP, -GAP);

/** The big model, and the small one that takes its job. As tall as the letters, on the same line. */
function Blocks() {
  return (
    <>
      <rect width="8" height="14" fill="currentColor" />
      <rect x="10" y="8" width="6" height="6" className="fill-small" />
    </>
  );
}

/** The two blocks and the name, as one drawing. */
export function Logo({ className = "h-6" }: LogoProps) {
  const starts = NAME.map((_, index) =>
    NAME.slice(0, index).reduce((sum, letter) => sum + LETTERS[letter].width + GAP, NAME_START),
  );
  return (
    <svg viewBox={`0 -5 ${WIDTH} 24`} role="img" aria-label="Swapdown" className={className}>
      <Blocks />
      <g fill="none" stroke="currentColor" strokeWidth="2">
        {NAME.map((letter, index) => (
          <path key={index} d={LETTERS[letter].path} transform={`translate(${starts[index]} 0)`} />
        ))}
      </g>
    </svg>
  );
}

/** Only the two blocks, for where the name does not fit. */
export function LogoIcon({ className = "size-6" }: LogoProps) {
  return (
    <svg viewBox="-1 -2 18 18" className={className} aria-hidden>
      <Blocks />
    </svg>
  );
}
