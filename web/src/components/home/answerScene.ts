// The scale next to the three answers. It tips to the one that is chosen.
import { blank, type Picture, stand } from "./pixels";
import { drawScale, drawSign } from "./scale";
import { ARROW_UP, BARBELL, BIG_MODEL, CROSS, DONE_LETTER, LETTER, SMALL_MODEL, TICK } from "./sprites";

const WIDTH = 116;
const HEIGHT = 78;
const POST = 57;
const REACH = 34;
const REP = 9; // frames for each half of a squat

/** How far the scale tips, what its sign shows and what the small model holds up. */
export const ANSWER_SCENES = {
  switch: { tilt: 0, sign: TICK, load: DONE_LETTER },
  train: { tilt: 5, sign: ARROW_UP, load: BARBELL },
  stay: { tilt: 10, sign: CROSS, load: LETTER },
};
export type AnswerName = keyof typeof ANSWER_SCENES;

/** The number of frames until everything stands still. */
export const SETTLED = 6 * REP;

/** `age` is the number of frames since the answer was chosen, and `from` how far the scale was tipped then. */
export function answerScene(name: AnswerName, age: number, from: number): Picture {
  const { tilt, sign, load } = ANSWER_SCENES[name];
  const picture = blank(WIDTH, HEIGHT);
  const share = Math.min(age / SETTLED, 1);
  const swing = (from - tilt) * Math.cos(4 * Math.PI * share) * (1 - share) ** 2;
  const scale = drawScale(picture, { x: POST, floor: HEIGHT, reach: REACH, plateWidth: 44, chainLength: 44, tilt: Math.round(tilt + swing) });
  drawSign(picture, POST, scale.beam, age > SETTLED / 3 ? sign : undefined);
  stand(picture, BIG_MODEL, POST + REACH, scale.right);

  // Training is a few squats. The last one ends standing.
  const isDown = name === "train" && age < SETTLED && Math.floor(age / REP) % 2 === 0;
  const robot = isDown ? SMALL_MODEL.slice(0, -2) : SMALL_MODEL;
  stand(picture, robot, POST - REACH, scale.left);
  stand(picture, load, POST - REACH, scale.left - robot.length);
  return picture;
}
