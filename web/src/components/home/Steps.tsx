"use client";

import { beltScene, FIRST_FRAME, STATION } from "./beltScene";
import { PixelArt } from "./PixelArt";
import { useFrames } from "./useFrames";

const STEPS = [
  {
    title: "Your app sends a copy",
    text: "It keeps using its own model, and never waits for us.",
    label: "A letter flies from an app to a big robot, and a copy of it falls onto a moving belt.",
  },
  {
    title: "Cheaper models try the job",
    text: "Each one answers up to 120 of your real calls, with the names and contact details we find taken out.",
    label: "The belt runs under five small robots. Copies go in, and yellow answers come out.",
  },
  {
    title: "The answers are marked blind",
    text: "Another model marks them without knowing who wrote which. You can read them all.",
    label: "The belt runs under a robot with a blindfold and a pencil. Answers come out with a tick or a cross.",
  },
];

/** The three steps along one belt. On small screens the belt is cut into three pieces, each above its own step. */
export function Steps() {
  const [box, frame] = useFrames(FIRST_FRAME);
  const picture = beltScene(frame);
  return (
    <div ref={box}>
      <ol className="mt-12 grid gap-y-12 [--u:min(3px,(100vw-2.5rem)/128)] sm:[--u:min(3px,(100vw-4rem)/128)] lg:grid-cols-3 lg:[--u:min(3px,(100vw-4rem)/384)]">
        {STEPS.map((step, index) => (
          <li key={step.title} className="md:max-lg:flex md:max-lg:items-center md:max-lg:gap-x-10">
            <div className="on-ground shrink-0 overflow-hidden pt-4">
              <PixelArt picture={picture.map((row) => row.slice(index * STATION, (index + 1) * STATION))} label={step.label} />
            </div>
            <div className="pt-6 lg:pr-8 md:max-lg:pt-0">
              <h3 className="text-[17px] leading-7 font-medium">{step.title}</h3>
              <p className="mt-1.5 max-w-[22rem] text-[15px] leading-6 text-pretty text-text/80">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
