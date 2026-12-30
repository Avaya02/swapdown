import run from "@/lib/training-run.json";

const { student, big } = run.models;
const loss = run.training_loss;
const first = loss[0][1];
const best = Math.min(...loss.map(([, value]) => value));
export const stops = [0, 1.6, 4.65, 6.1];

export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export function smooth(n: number) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}

// Loss drives the hardening front through the foam. It is never an exam score.
function hardening(t: number) {
  if (t >= 1) return 1;
  const step = mix(loss[0][0], loss[loss.length - 1][0], clamp(t));
  const i = loss.findLastIndex(([s]) => s <= step);
  const [s, value] = loss[i];
  const [next, target] = loss[i + 1];
  const v = mix(value, target, smooth((step - s) / (next - s)));
  return (first - v) / (first - best);
}

export function dimensions(phone: boolean) {
  return phone
    ? { beam: 766, height: 332, thick: 85, post: 105, radius: 73, wide: 298, slim: 119, depth: 32 }
    : { beam: 829, height: 180, thick: 49, post: 88, radius: 53, wide: 228, slim: 72, depth: 22 };
}

export type Geometry = ReturnType<typeof dimensions>;

// The floor is y=0. The beam pivots about the centre of the steel post.
export function pose(g: Geometry, time: number, pressure: number) {
  const { height, beam, post, slim, wide, depth } = g;
  const smallSeat = beam - slim * 1.23;
  const trained = time > stops[2];
  const take = trained ? time - stops[2] : time;
  const release = smooth((time - stops[1]) / 0.36);
  const shift = smooth(take / 0.59) * (trained ? 1 : 1 - smooth((time - 1.84) / 0.53));
  const firm = hardening((time - 2.4) / (stops[2] - 2.4));
  const impact = clamp((take - 0.45) / 0.33);
  const ring = Math.max(0, take - 0.78);
  const swing = Math.sin(ring * 12) * Math.exp(-ring * 5) * clamp((1.4 - take) * 6);
  const sag = trained
    ? (1 - student.after.score / big.after.score) * impact + 0.085 * swing
    : (1 - student.before.score / big.after.score) * (impact * impact + 0.4 * swing) * (1 - release);
  const drop = height * sag + pressure * 5;
  const angle = Math.atan2(drop, smallSeat - post);
  const bigX = mix(beam - wide - depth * 1.95, beam + depth * 2.55, shift);
  const smallX = mix(1000 - depth - slim, smallSeat - slim / 2, shift);
  // The small block passes in front during the exchange, then sits flush.
  const slide = Math.sin(shift * Math.PI);
  const scale = mix(1, 1000 / (beam + depth * 3.55 + wide), shift);
  const reveal = take >= 1.4 && shift === 1 && (trained || time <= stops[1]);
  return {
    scale, angle, firm, shift, impact, swing, release, trained, reveal,
    bigX, smallX, slide, smallHeight: height - drop * shift,
    lean: angle * shift, drop,
  };
}

export type Pose = ReturnType<typeof pose>;
