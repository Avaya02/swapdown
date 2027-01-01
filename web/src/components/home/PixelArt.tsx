import type { CSSProperties } from "react";
import { INKS, type Picture, toPaths } from "./pixels";

type PixelArtProps = { picture: Picture; label: string; className?: string; style?: CSSProperties };

/** Shows a drawing as SVG. Each of its pixels is `--u` wide, which page.tsx sets for every screen size. */
export function PixelArt({ picture, label, className = "", style }: PixelArtProps) {
  const [width, height] = [picture[0].length, picture.length];
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      className={`block max-w-none ${className}`}
      style={{ width: `calc(${width} * var(--u))`, height: `calc(${height} * var(--u))`, ...style }}
    >
      {toPaths(picture).map(({ ink, path }) => (
        <path key={ink} d={path} fill={INKS[ink]} />
      ))}
    </svg>
  );
}
