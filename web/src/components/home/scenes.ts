import { blank, box, type Picture, stand } from "./pixels";
import { APP, BIG_MODEL, COPY, LETTER, MARKER, RIGHT_ANSWER, SMALL_MODEL, TRAY, WRONG_ANSWER } from "./sprites";

const WIDTH = 90;
const FLOOR = 38;

/** The app keeps asking its big model, and a copy of the call drops into Swapdown's tray. */
export function copyScene(): Picture {
  const picture = blank(WIDTH, FLOOR);
  stand(picture, APP, 14, FLOOR);
  stand(picture, BIG_MODEL, 77, FLOOR);
  for (let x = 31; x < 62; x += 3) box(picture, x, 4, 1, 1, "b");
  stand(picture, LETTER, 46, 8);
  stand(picture, COPY, 46, 27);
  stand(picture, TRAY, 46, FLOOR);
  return picture;
}

/** Cheaper models, each with the same question. */
export function examScene(): Picture {
  const picture = blank(WIDTH, FLOOR);
  for (let x = 7; x < WIDTH; x += 18) {
    stand(picture, SMALL_MODEL, x, FLOOR);
    stand(picture, LETTER, x, FLOOR - SMALL_MODEL.length);
  }
  return picture;
}

/** A model with a blindfold, and the answers it has marked. */
export function markScene(): Picture {
  const picture = blank(WIDTH, FLOOR);
  stand(picture, RIGHT_ANSWER, 7, FLOOR);
  stand(picture, RIGHT_ANSWER, 25, FLOOR);
  stand(picture, WRONG_ANSWER, 43, FLOOR);
  stand(picture, MARKER, 70, FLOOR);
  return picture;
}
