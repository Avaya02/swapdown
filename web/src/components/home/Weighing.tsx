"use client";

import { useEffect, useRef, useState } from "react";
import { PixelArt } from "./PixelArt";
import { FIRST_FRAME, WEIGHING, weighingScene } from "./weighingScene";

const FRAME_MS = 1000 / 24;

/** Plays the weighing while it is on screen. It stays still for people who ask for less motion. */
export function Weighing({ label }: { label: string }) {
  const [frame, setFrame] = useState(FIRST_FRAME);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => setFrame((current) => current + 1), FRAME_MS);
    });
    observer.observe(box.current);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={box}>
      <PixelArt picture={weighingScene(frame)} label={label} className="relative" style={{ left: `calc(var(--at) - ${WEIGHING.post} * var(--u))` }} />
    </div>
  );
}
