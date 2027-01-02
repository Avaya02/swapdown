"use client";

import { PixelArt } from "./PixelArt";
import { useFrames } from "./useFrames";
import { FIRST_FRAME, WEIGHING, weighingScene } from "./weighingScene";

/** Plays the weighing while it is on screen. */
export function Weighing({ label }: { label: string }) {
  const [box, frame] = useFrames(FIRST_FRAME);
  return (
    <div ref={box}>
      <PixelArt picture={weighingScene(frame)} label={label} className="relative" style={{ left: `calc(var(--at) - ${WEIGHING.post} * var(--u))` }} />
    </div>
  );
}
