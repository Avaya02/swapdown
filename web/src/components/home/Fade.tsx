// The edge between two grounds of the home page: one colour breaks up into the next, block by block.

/** Which blocks change first: the lower the number, the sooner. Known as a Bayer matrix. */
const ORDER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const SIZE = ORDER.length;
const ROWS = 7; // from one colour to the next

/** A small tile with the blocks that have reached colour number `step`, as a picture that CSS can repeat. */
function tile(step: number, rows: number): string {
  let path = "";
  for (let y = 0; y < rows; y++) {
    const progress = (y + 0.5) / ROWS - (step - 1);
    for (let x = 0; x < SIZE; x++) {
      if (progress > (ORDER[y % SIZE][x] + 0.5) / SIZE ** 2) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SIZE} ${rows}' shape-rendering='crispEdges'><path d='${path}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Goes through `colors` from top to bottom. Each block is two drawn pixels wide. */
export function Fade({ colors }: { colors: string[] }) {
  const rows = ROWS * (colors.length - 1);
  return (
    <div aria-hidden className="relative" style={{ height: `calc(${rows * 2} * var(--u))`, background: `var(--color-${colors[0]})` }}>
      {colors.slice(1).map((color, index) => (
        <div
          key={color}
          className="absolute inset-0"
          style={{
            background: `var(--color-${color})`,
            maskImage: tile(index + 1, rows),
            maskSize: `calc(${SIZE * 2} * var(--u)) 100%`,
            maskRepeat: "repeat-x",
          }}
        />
      ))}
    </div>
  );
}
