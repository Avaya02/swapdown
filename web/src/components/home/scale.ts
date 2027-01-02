import { box, line, type Picture, stand } from "./pixels";

type ScaleShape = {
  /** Where the post stands, and the row its foot rests on. */
  x: number;
  floor: number;
  /** From the post to the middle of each plate. */
  reach: number;
  plateWidth: number;
  chainLength: number;
  /** How far the right plate sinks. The left one rises as much. */
  tilt: number;
};

const PLATE_HEIGHT = 14; // above the floor, when level
const BEAM_THICKNESS = 3;

/** Draws a pair of scales and returns the rows of its beam and of each plate, where a robot can stand. */
export function drawScale(picture: Picture, { x, floor, reach, plateWidth, chainLength, tilt }: ScaleShape) {
  const beam = floor - PLATE_HEIGHT - chainLength - BEAM_THICKNESS;
  drawPost(picture, x, beam, floor);
  line(picture, [x - reach - 4, beam - tilt], [x + reach + 4, beam + tilt], "b", BEAM_THICKNESS);

  const level = floor - PLATE_HEIGHT;
  const plates = { left: level - tilt, right: level + tilt };
  drawPlate(picture, x - reach, plates.left, plateWidth, chainLength);
  drawPlate(picture, x + reach, plates.right, plateWidth, chainLength);
  return { ...plates, beam };
}

/** The post on its foot, with room for a sign on top. */
function drawPost(picture: Picture, x: number, beam: number, floor: number) {
  box(picture, x - 2, beam - 3, 5, floor - beam, "d");
  box(picture, x - 13, floor - 6, 27, 3, "d");
  box(picture, x - 20, floor - 3, 41, 3, "d");
}

/** A plate on two chains. `top` is the row a robot's feet stand on. */
function drawPlate(picture: Picture, centre: number, top: number, width: number, chainLength: number) {
  const half = width / 2;
  line(picture, [centre, top - chainLength], [centre - half + 1, top - 1], "l");
  line(picture, [centre, top - chainLength], [centre + half - 1, top - 1], "l");
  box(picture, centre - half, top, width + 1, 2, "b");
  box(picture, centre - half + 4, top + 2, width - 7, 1, "b");
}

/** The sign on top of the post. It is empty until there is something to show. */
export function drawSign(picture: Picture, x: number, beam: number, drawing?: string[]) {
  box(picture, x - 7, beam - 13, 15, 12, "d");
  if (drawing) stand(picture, drawing, x, beam - 4);
}
