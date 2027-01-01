// The pictures on the home page are drawn here, one letter per pixel. PixelArt.tsx turns them into SVG.

/** Rows of letters. Each letter names a colour in INKS, and "." is see-through. */
export type Picture = string[][];

/** The colour behind each letter. The first two swap when a picture moves between the two grounds (globals.css). */
export const INKS: Record<string, string> = {
  b: "var(--figure)", // body
  k: "var(--bg)", // line on a body
  e: "var(--color-light)", // eye
  i: "var(--color-ink)",
  d: "var(--color-deep)",
  s: "var(--color-soft)",
  l: "var(--color-line)",
  a: "var(--color-small)",
};

/** A see-through picture to draw on. */
export function blank(width: number, height: number): Picture {
  return Array.from({ length: height }, () => Array<string>(width).fill("."));
}

/** Colours one pixel, and ignores it when it falls outside the picture. */
function dot(picture: Picture, x: number, y: number, ink: string) {
  if (picture[y]?.[x] !== undefined) picture[y][x] = ink;
}

export function box(picture: Picture, x: number, y: number, width: number, height: number, ink: string) {
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) dot(picture, column, row, ink);
  }
}

/** A straight line that is one pixel wide and `height` pixels tall at every step. */
export function line(picture: Picture, from: [number, number], to: [number, number], ink: string, height = 1) {
  const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(from[0] + ((to[0] - from[0]) * step) / steps);
    const y = Math.round(from[1] + ((to[1] - from[1]) * step) / steps);
    box(picture, x, y, 1, height, ink);
  }
}

/** Puts a small drawing with its feet on `floor` and its middle at `centre`. */
export function stand(picture: Picture, drawing: string[], centre: number, floor: number) {
  const left = centre - Math.floor(drawing[0].length / 2);
  const top = floor - drawing.length;
  drawing.forEach((row, y) => [...row].forEach((ink, x) => ink !== "." && dot(picture, left + x, top + y, ink)));
}

/** One SVG path per colour. Neighbours of the same colour in a row become one long rectangle. */
export function toPaths(picture: Picture): { ink: string; path: string }[] {
  const paths = new Map<string, string>();
  picture.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ink = row[x];
      let width = 1;
      while (row[x + width] === ink) width++;
      if (ink !== ".") paths.set(ink, `${paths.get(ink) ?? ""}M${x} ${y}h${width}v1h-${width}z`);
      x += width;
    }
  });
  return [...paths].map(([ink, path]) => ({ ink, path }));
}
