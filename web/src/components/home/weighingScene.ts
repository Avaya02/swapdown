// The moving picture at the top of the page, as a flip book: weighingScene(frame) draws one page of it.
// Cheaper models leave the shelf one by one and are weighed against today's big model.
import { blank, box, type Picture, stand } from "./pixels";
import { drawScale } from "./scale";
import { APP, BIG_MODEL, CROSS, DONE_LETTER, LETTER, SHELF, SMALL_MODEL, SMALL_STEP, TICK } from "./sprites";

/** The size of the picture and the columns where things stand. `left` and `right` are its outer edges. */
export const WEIGHING = { width: 308, height: 76, left: 10, shelf: 24, small: 166, post: 200, big: 234, app: 284, right: 298 };
const { width, height: floor, post } = WEIGHING;

// Where a small model goes, in columns from the left.
const AT = { shelf: WEIGHING.shelf, edge: post - 64, plate: WEIGHING.small, post, app: WEIGHING.app };
const EMPTY_TILT = 6;

// How many frames each part of a visit takes, and the frame on which each part ends.
const WALK = 60;
const HOP = 14;
const LAND = WALK + HOP;
const SETTLE = LAND + 40;
const JUDGE = SETTLE + 36;
const ENDS = { walk: WALK, land: LAND, settle: SETTLE, judge: JUDGE, down: JUDGE + HOP };
const LEAVE = { back: WALK, app: 45 };

// The first visitor is too light and goes back. The second keeps up, and takes its work to the app.
// Each one sets off early enough to reach the scale just after the one before has left the plate.
const NEXT = ENDS.down + 16 - WALK;
const VISITS = [
  { start: 0, keepsUp: false },
  { start: NEXT, keepsUp: true },
];
const LOOP = 2 * NEXT;

/** The page shown before anything moves: a small model that keeps up. */
export const FIRST_FRAME = NEXT + ENDS.settle + 24;

const between = (from: number, to: number, share: number) => from + (to - from) * share;

export function weighingScene(frame: number): Picture {
  const picture = blank(width, floor);
  // A visit lasts longer than one loop, so the same visitor can still be leaving while it sets off again.
  const visits = VISITS.flatMap(({ start, keepsUp }) => {
    const age = (frame - start + LOOP) % LOOP;
    return [{ age, keepsUp }, { age: age + LOOP, keepsUp }];
  });
  const weighed = visits.find(({ age }) => age >= ENDS.land && age < ENDS.down);

  const tilt = weighed ? tiltAt(weighed.age, weighed.keepsUp) : EMPTY_TILT;
  const scale = drawScale(picture, { x: post, floor, reach: 34, plateWidth: 44, chainLength: 44, tilt: Math.round(tilt) });
  stand(picture, BIG_MODEL, post + 34, scale.right);
  drawSign(picture, scale.beam, weighed && weighed.age >= ENDS.settle ? weighed.keepsUp : undefined);

  for (const visit of visits) drawVisitor(picture, visit.age, visit.keepsUp, scale.left);
  // Drawn last, so a small model walks out from behind the shelf and in behind the app.
  stand(picture, SHELF, AT.shelf, floor);
  stand(picture, APP, AT.app, floor);
  return picture;
}

/** A small model that keeps up brings the scale level. One that is too light only makes it dip. */
function tiltAt(age: number, keepsUp: boolean): number {
  const settled = Math.min((age - ENDS.land) / (ENDS.settle - ENDS.land), 1);
  if (!keepsUp) return EMPTY_TILT - 4 * Math.sin(Math.PI * settled) * (1 - settled);
  const level = EMPTY_TILT * Math.cos(3 * Math.PI * settled) * (1 - settled) ** 2;
  const leaving = Math.max((age - ENDS.judge) / HOP, 0);
  return between(level, EMPTY_TILT, leaving);
}

function drawSign(picture: Picture, beam: number, keepsUp?: boolean) {
  box(picture, post - 7, beam - 13, 15, 12, "d");
  if (keepsUp !== undefined) stand(picture, keepsUp ? TICK : CROSS, post, beam - 4);
}

function drawVisitor(picture: Picture, age: number, keepsUp: boolean, plate: number) {
  const place = placeAt(age, keepsUp, plate);
  if (!place) return;
  const isStepping = place.isWalking && Math.floor(age / 4) % 2 === 1;
  const robot = isStepping ? SMALL_STEP : SMALL_MODEL;
  const isGoingBack = !keepsUp && age >= ENDS.judge;
  const feet = Math.round(place.feet) - (isStepping ? 1 : 0);
  const x = Math.round(place.x);
  stand(picture, isGoingBack ? robot.map(mirrored) : robot, x, feet);
  stand(picture, keepsUp && age >= ENDS.settle ? DONE_LETTER : LETTER, x, feet - robot.length);
}

const mirrored = (row: string) => [...row].reverse().join("");

/** Where a visitor's feet are at this age, or nothing once it has left. */
function placeAt(age: number, keepsUp: boolean, plate: number) {
  if (age < ENDS.walk) return { x: between(AT.shelf, AT.edge, age / ENDS.walk), feet: floor, isWalking: true };
  if (age < ENDS.land) return hop(AT.edge, AT.plate, floor, plate, (age - ENDS.walk) / HOP);
  if (age < ENDS.judge) return { x: AT.plate, feet: plate, isWalking: false };
  const target = keepsUp ? AT.post : AT.edge;
  if (age < ENDS.down) return hop(AT.plate, target, plate, floor, (age - ENDS.judge) / HOP);
  const share = (age - ENDS.down) / (keepsUp ? LEAVE.app : LEAVE.back);
  if (share >= 1) return undefined;
  return { x: between(target, keepsUp ? AT.app : AT.shelf, share), feet: floor, isWalking: true };
}

function hop(fromX: number, toX: number, fromFeet: number, toFeet: number, share: number) {
  return { x: between(fromX, toX, share), feet: between(fromFeet, toFeet, share) - 9 * Math.sin(Math.PI * share), isWalking: false };
}
