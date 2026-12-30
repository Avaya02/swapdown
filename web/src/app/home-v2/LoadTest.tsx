"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { pct } from "@/lib/format";
import { PROMPT_FILE } from "@/lib/setupPrompt";
import run from "@/lib/training-run.json";
import { clamp, dimensions, mix, pose, smooth, stops } from "./mechanics";
import { createStudio } from "./studio";
import styles from "./home.module.css";

const labels = ["Swap it", "Train it", "Swap it again", "Replay"];
const { student, big } = run.models;
const descriptions = [
  "Swapdown trains a small open model to do one job your app pays a big model for, then proves it can before you switch.",
  `Reading what AI assistants said about a brand, the untrained model scored ${pct(student.before.score)}. The big model scored ${pct(big.after.score)}.`,
  `The small model trained on checked examples. Now it faces the same ${run.cases} cases it never saw in training.`,
  `The trained model scored ${pct(student.after.score)} on ${run.cases} unseen cases. The big model scored ${pct(big.after.score)}. They’re level.`,
];
const pending = ["Resetting…", "Swapping…", "Training…", "Swapping…"];
const during = [
  descriptions[0],
  descriptions[0],
  "The small model learns from checked examples. The exam cases stay out of its training data.",
  descriptions[2],
];
const marks = [0, 0.28, 0.58, 0.94];

export function LoadTest({ prompt, children }: { prompt: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const advance = useRef<() => void>(() => {});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const runway = track.current!;
    const frame = stage.current!;
    const scene = rig.current!;
    const title = heading.current!;
    const controls = actions.current!;
    const words = Array.from(title.querySelectorAll("span"));
    const page = runway.parentElement!;
    const studio = createStudio(canvas.current!);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia("(max-width: 680px)");
    const chapters = Array.from(page.querySelectorAll("section"));
    let screen = 0, travel = 0, width = 0, floor = 0;
    let centres: number[] = [];
    let g = dimensions(phone.matches);
    let requested = 0, time = 0, target = 0;
    let pointer = 0, pressure = 0, velocity = 0;
    let frameId = 0, last = 0, dirty = true;
    let playing = false, rewinding = false;
    let lastY = -1;
    let renderedTime = -1, renderedPressure = -1;
    let done = false;

    function wake() {
      if (!frameId) frameId = requestAnimationFrame(tick);
    }

    function measure() {
      screen = frame.offsetHeight;
      travel = Math.max(0, runway.offsetHeight - screen);
      width = scene.offsetWidth;
      floor = scene.offsetTop;
      g = dimensions(phone.matches);
      const readingLine = screen * (phone.matches ? .72 : .5);
      centres = chapters.map((chapter) => chapter.offsetTop + chapter.offsetHeight / 2 - readingLine);
      studio.resize(width, g, getComputedStyle(title).fontFamily);
      dirty = true;
      wake();
    }

    function choose(next: number) {
      if (requested === next) return;
      requested = next;
      setStep(next);
    }

    advance.current = () => {
      if (playing) return;
      const next = (requested + 1) % marks.length;
      playing = true;
      setBusy(true);
      choose(next);
      // Move only through the pinned part. Native scrolling resumes from this exact scene.
      window.scrollTo({ top: Math.round(travel * marks[next]), behavior: "instant" });
      rewinding = next === 0;
      wake();
    };

    function scroll() {
      const y = Math.max(0, window.scrollY);
      if (y === lastY && !dirty) return;
      lastY = y;
      if (reduced.matches) {
        choose(0);
        target = time = stops[3];
        pressure = pointer = velocity = 0;
        frame.style.removeProperty("--fold");
        runway.style.removeProperty("--depart");
        scene.style.removeProperty("transform");
        return;
      }
      const progress = travel ? y / travel : 1;
      const fold = smooth((y - travel) / (screen * 0.62));
      const mobile = phone.matches;
      frame.style.setProperty("--fold", String(fold));
      runway.style.setProperty("--depart", `${Math.max(0, y - travel)}px`);
      const endScale = mobile ? Math.min(0.91, screen * 0.39 / (width * 0.8)) :
        Math.min(0.62, innerWidth * 0.47 / width);
      const newFloor = mobile ? screen * 0.41 : screen * 0.49 + width * endScale * 0.16;
      scene.style.transform = `translate(${mobile ? 0 : innerWidth * 0.22 * fold}px,${(newFloor - floor) * fold}px) scale(${mix(1, endScale, fold)})`;
      if (fold > 0) pointer = 0;
      const state = progress < 0.05 ? 0 : progress < 0.37 ? 1 : progress < 0.73 ? 2 : 3;
      if (state !== 0) rewinding = false;
      choose(state);
      target = stops[state];
      if (y > centres[0] - screen * 0.45) {
        // Bring the supports back apart for the handoff, then put the original
        // model back on duty as the fallback section reaches the reader.
        const along = y - centres[1];
        if (along > -0.33 * screen && along < -0.04 * screen) target = stops[2];
        if (y > centres[2] - 0.25 * screen) target = stops[2];
        if (y > centres[3] - 0.22 * screen) target = stops[3];
      }
    }

    function paint() {
      const state = pose(g, time, pressure);
      studio.paint(state);
      const { angle, scale, swing, shift, trained, impact, release } = state;
      const px = width / 1000;
      const roll = trained ? swing * 0.27 : impact * (1 - release);
      title.style.transform = `scale(${scale}) translateY(${-g.height * px}px) translateX(${g.post * px}px) rotate(${angle}rad) translateX(${-g.post * px}px)`;
      words.forEach((word, i) => {
        // Stagger the impacts so the trailing type catches the word ahead.
        const mobile = phone.matches;
        const offset = mobile ? i % 2 : i;
        const collision = smooth((roll - (3 - offset) * 0.075) * 1.45);
        const stretch = mobile ? (i < 2 ? .55 : .764) : .61;
        const slide = mobile ? [34, 12, 28, 9][i] : [52, 39, 20, 8][i];
        const dx = (collision * slide + swing * (14 - offset * 3) + pressure * (3 + i)) * px;
        const lean = ((i % 2 ? -1 : 1) * collision * 1.8 + swing * 5 + pressure * 0.6) * shift;
        word.style.transform = `translateX(${dx / stretch}px) skewX(${lean}deg)`;
      });
      renderedTime = time;
      renderedPressure = pressure;
    }

    function tick(now: number) {
      frameId = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      scroll();
      const distance = target - time;
      const speed = rewinding ? 2.25 : distance < 0 ? 1.65 : distance > 3.1 ? 2.3 : 1;
      time += Math.sign(distance) * Math.min(Math.abs(distance), dt * speed);
      // On replay, unload the firm block and reset it once it is off the beam.
      if (rewinding && time <= stops[2]) {
        time = 0;
        rewinding = false;
      }
      velocity += ((pointer - pressure) * 175 - 18 * velocity) * dt;
      pressure += velocity * dt;
      if (Math.abs(pressure - pointer) < 0.001 && Math.abs(velocity) < 0.004) {
        pressure = pointer;
        velocity = 0;
      }
      if (dirty || time !== renderedTime || pressure !== renderedPressure) paint();
      dirty = false;
      const wasPlaying = playing;
      playing = time !== target;
      if (wasPlaying !== playing) {
        setBusy(playing);
      }
      if (playing || pressure !== pointer || velocity) wake();
    }

    function hover(event: PointerEvent) {
      if (reduced.matches || event.pointerType === "touch" || window.scrollY > travel) return;
      const bounds = scene.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (bounds.top - event.clientY) / bounds.width;
      const across = clamp((x - g.post / 1000) * 1.4);
      const near = 1 - smooth(Math.abs(y - (g.height + g.thick) / 1000) * 5.5);
      pointer = near * across * (1 - smooth((x - 0.8) * 6));
      wake();
    }
    function leave() { pointer = 0; wake(); }
    function revealControls() {
      if (!reduced.matches && window.scrollY > travel) {
        window.scrollTo({ top: travel, behavior: "instant" });
      }
    }

    const resize = new ResizeObserver(measure);
    resize.observe(frame);
    resize.observe(scene);
    reduced.addEventListener("change", measure);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("pointermove", hover, { passive: true });
    document.addEventListener("pointerleave", leave);
    controls.addEventListener("focusin", revealControls);
    measure();
    scroll();
    time = target;
    document.fonts.ready.then(() => { if (!done) measure(); });
    return () => {
      done = true;
      cancelAnimationFrame(frameId);
      resize.disconnect();
      reduced.removeEventListener("change", measure);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("pointermove", hover);
      document.removeEventListener("pointerleave", leave);
      controls.removeEventListener("focusin", revealControls);
    };
  }, []);

  return (
    <>
      <div ref={stage} className={styles.stage}>
        <div className={styles.rig} ref={rig}>
          <canvas aria-hidden ref={canvas} className={styles.canvas} />
          <h1 ref={heading} className={styles.type} aria-label="Small model. Same job.">
            <span>Small</span>{" "}<span>model.</span>{" "}
            <span>Same</span>{" "}<span>job.</span>
          </h1>
        </div>
      </div>
      <div ref={track} className={styles.track}>
        <div className={styles.intro}>
          {children}
          <div className={styles.base}>
            <p aria-live="polite" aria-atomic="true">
              {busy ? during[step] : descriptions[step]}
            </p>
            <div className={styles.controls} ref={actions}>
              <button className={styles.action} type="button" aria-disabled={busy} onClick={() => advance.current()}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                  {(busy ? step === 0 : step === 3) ? <path d="M3 4v7h7M3 11a9 9 0 1 1 2 7"/> :
                   (busy ? step === 2 : step === 1) ? <path d="M2 20h6v-6h6V8h6V2"/> :
                   <path d="M2 7h19m-5-5 5 5-5 5m6 5H3m5-5-5 5 5 5"/>}
                </svg>
                {busy ? pending[step] : labels[step]}
              </button>
              <Setup prompt={prompt} quiet />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function Setup({ prompt, quiet = false }: { prompt: string; quiet?: boolean }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    } catch {
      window.location.assign(PROMPT_FILE);
    }
  }

  return (
    <button className={quiet ? styles.quiet : styles.action} onClick={copy} type="button">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        {copied ? <path d="m4 12 5 5L20 6" /> : <>
          <rect x="8" y="8" width="13" height="13" rx="2" />
          <path d="M15 5.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h.5" />
        </>}
      </svg>
      <span aria-live="polite">{copied ? "Copied" : "Copy setup prompt"}</span>
    </button>
  );
}
