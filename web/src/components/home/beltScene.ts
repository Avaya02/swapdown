// The moving picture of "how it works": one belt that carries a copy of every call past three stations.
import { blank, box, type Picture, stand } from "./pixels";
import { ANSWER, APP, BIG_MODEL, COPY, DONE_LETTER, FAILED_LETTER, LETTER, MARKER, SMALL_MODEL } from "./sprites";

/** One station is this many columns wide, and the picture is three of them. */
export const STATION = 128;
const WIDTH = 3 * STATION;
const LEDGE = 46; // where everyone stands
const BELT = 60; // where the calls ride
const HEIGHT = BELT + 8;

// Columns where things stand.
const AT = { app: 22, slot: 62, big: 104, models: [152, 172, 192, 212, 232], marker: 322 };
// Calls go in as copies, come out of the first tunnel answered, and out of the second one marked.
const TUNNELS = [
  { from: 142, to: 242 },
  { from: 306, to: 334 },
];

const SPEED = 0.75; // columns a frame
const SPACING = 42; // columns between two calls
const EVERY = SPACING / SPEED; // frames between two calls
const FALL = 12; // frames a copy takes to reach the belt
const FLIGHT = { from: AT.app + 16, to: AT.big - 14, height: 15 };

/** The page shown before anything moves: a copy on its way down. */
export const FIRST_FRAME = 20 * EVERY + 24;

export function beltScene(frame: number): Picture {
  const picture = blank(WIDTH, HEIGHT);
  drawBelt(picture, frame);
  drawCalls(picture, frame);
  drawLedge(picture);

  stand(picture, APP, AT.app, LEDGE);
  stand(picture, BIG_MODEL, AT.big, LEDGE);
  AT.models.forEach((x, index) => {
    const feet = LEDGE - (Math.floor(frame / 6 + index * 2) % 10 === 0 ? 1 : 0);
    stand(picture, SMALL_MODEL, x, feet);
    stand(picture, LETTER, x, feet - SMALL_MODEL.length);
  });
  stand(picture, MARKER, AT.marker, LEDGE);
  return picture;
}

function drawBelt(picture: Picture, frame: number) {
  box(picture, 0, BELT, WIDTH, 2, "l");
  box(picture, 0, BELT + 2, WIDTH, HEIGHT - BELT - 2, "d");
  const shift = Math.floor(frame * SPEED) % 8;
  for (let x = shift - 8; x < WIDTH; x += 8) box(picture, x, BELT + 4, 3, 2, "s");
}

/** The floor everyone stands on, with a slot for the copies and a tunnel under the models and the marker. */
function drawLedge(picture: Picture) {
  for (const { from, to } of TUNNELS) box(picture, from, LEDGE, to - from, BELT - LEDGE, "d");
  box(picture, 0, LEDGE, AT.slot - 8, 2, "l");
  box(picture, AT.slot + 9, LEDGE, WIDTH, 2, "l");
}

function drawCalls(picture: Picture, frame: number) {
  for (let x = FLIGHT.from; x <= FLIGHT.to; x += 5) box(picture, x, FLIGHT.height - 4, 1, 1, "l");
  const newest = Math.floor(frame / EVERY);
  const oldest = Math.max(newest - Math.ceil((WIDTH - AT.slot) / SPACING), 0);
  for (let call = newest; call >= oldest; call--) drawCall(picture, frame - call * EVERY, call);
}

/** One call: it flies to the big model, and halfway there a copy falls onto the belt and rides along. */
function drawCall(picture: Picture, age: number, call: number) {
  const halfway = (AT.slot - FLIGHT.from) / 1.3;
  const flown = FLIGHT.from + age * 1.3;
  if (flown <= FLIGHT.to) stand(picture, LETTER, Math.round(flown), FLIGHT.height);
  if (age < halfway) return;

  const fallen = Math.min((age - halfway) / FALL, 1);
  const feet = FLIGHT.height + (BELT - FLIGHT.height) * fallen ** 2;
  const x = AT.slot + Math.max(age - halfway - FALL, 0) * SPEED;
  stand(picture, drawingAt(x, call), Math.round(x), Math.round(feet));
}

function drawingAt(x: number, call: number): string[] {
  const [answered, marked] = TUNNELS.map(({ from, to }) => x > (from + to) / 2);
  if (marked) return call % 3 === 2 ? FAILED_LETTER : DONE_LETTER;
  return answered ? ANSWER : COPY;
}
