import { blank, box, type Picture, stand } from "./pixels";
import { drawScale } from "./scale";
import {
  APP,
  BIG_MODEL,
  CAP,
  COPY,
  DONE_LETTER,
  LETTER,
  MARKER,
  RIGHT_ANSWER,
  SMALL_CARRIER,
  SMALL_MODEL,
  TRAY,
  WRONG_ANSWER,
} from "./sprites";

/** The picture at the top of the page. `post` is the column where the scale stands. */
export const HERO = { width: 640, height: 112, post: 420 };

/** Calls wait on the left, both models hold the same one, and finished ones leave on the right. */
export function heroScene(): Picture {
  const { width, height: floor, post } = HERO;
  const picture = blank(width, floor);
  drawSun(picture, post, floor - 36, 72);

  const plates = drawScale(picture, { x: post, floor, reach: 42, plateWidth: 48, chainLength: 72 });
  carry(picture, BIG_MODEL, post - 42, plates.left);
  carry(picture, SMALL_CARRIER, post + 42, plates.right);

  for (let x = post - 90; x > 0; x -= 20) stand(picture, LETTER, x, floor);
  for (let x = post + 90; x < width; x += 20) stand(picture, DONE_LETTER, x, floor);
  return picture;
}

/** A robot with a letter on its head or in its hands. */
function carry(picture: Picture, robot: string[], x: number, floor: number) {
  stand(picture, robot, x, floor);
  stand(picture, LETTER, x, floor - robot.length);
}

/** A round halftone. Its dots grow towards the floor. */
function drawSun(picture: Picture, centre: number, middle: number, radius: number) {
  const gap = 6;
  for (let y = -radius; y <= radius; y += gap) {
    for (let x = -radius; x <= radius; x += gap) {
      const size = 1 + Math.round((4 * (y + radius)) / (2 * radius));
      if (Math.hypot(x, y) < radius) box(picture, centre + x, middle + y, size, size, "s");
    }
  }
}

const STEP = { width: 98, height: 46 };

/** The app keeps asking its big model, and a copy of the call drops into Swapdown's tray. */
export function copyScene(): Picture {
  const picture = blank(STEP.width, STEP.height);
  stand(picture, APP, 14, STEP.height);
  stand(picture, BIG_MODEL, 81, STEP.height);
  for (let x = 31; x < 64; x += 3) box(picture, x, 12, 1, 1, "b");
  for (let y = 17; y < 26; y += 3) box(picture, 46, y, 1, 1, "b");
  stand(picture, LETTER, 47, 16);
  stand(picture, COPY, 47, 35);
  stand(picture, TRAY, 46, STEP.height);
  return picture;
}

/** Five cheaper models, each with the same question. */
export function examScene(): Picture {
  const picture = blank(STEP.width, STEP.height);
  for (let x = 7; x < STEP.width; x += 20) carry(picture, SMALL_CARRIER, x, STEP.height);
  return picture;
}

/** A model with a blindfold, and the answers it has marked. */
export function markScene(): Picture {
  const picture = blank(STEP.width, STEP.height);
  stand(picture, RIGHT_ANSWER, 7, STEP.height);
  stand(picture, RIGHT_ANSWER, 26, STEP.height);
  stand(picture, WRONG_ANSWER, 45, STEP.height);
  stand(picture, MARKER, 72, STEP.height);
  return picture;
}

const ANSWER = { width: 98, height: 98, post: 49 };

/** The letter shows who gets the job: the small model, the small model once trained, or still the big one. */
export function answerScene(answer: "switch" | "train" | "stay"): Picture {
  const { width, height: floor, post } = ANSWER;
  const picture = blank(width, floor);
  const tilt = answer === "stay" ? 8 : 0;
  const plates = drawScale(picture, { x: post, floor, reach: 26, plateWidth: 44, chainLength: 66, tilt });
  const [left, right] = [post - 26, post + 26];

  if (answer === "stay") {
    carry(picture, BIG_MODEL, left, plates.left);
    stand(picture, SMALL_MODEL, right, plates.right);
    return picture;
  }
  stand(picture, BIG_MODEL, left, plates.left);
  if (answer === "switch") {
    carry(picture, SMALL_CARRIER, right, plates.right);
  } else {
    stand(picture, SMALL_MODEL, right - 8, plates.right);
    stand(picture, CAP, right - 8, plates.right - SMALL_MODEL.length + 4);
    stand(picture, LETTER, right + 9, plates.right);
  }
  return picture;
}

/** The small models walk off with the work. */
export function leavingScene(): Picture {
  const picture = blank(74, SMALL_CARRIER.length + LETTER.length);
  for (const x of [7, 35, 63]) carry(picture, SMALL_CARRIER, x, picture.length);
  return picture;
}
