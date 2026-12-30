import { pct } from "@/lib/format";
import run from "@/lib/training-run.json";
import { makeMaterials } from "./materials";
import { mix, type Geometry, type Pose } from "./mechanics";

type Paint = string | CanvasGradient | CanvasPattern;
type Stop = [number, string];
const { student, big } = run.models;

// An oblique studio camera. Everything is in stage units, including the
// light footprints. The DOM type uses the same floor, scale and pivot.
export function createStudio(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const materials = makeMaterials(ctx);
  let geometry: Geometry, face: string, resolution: number;
  let phone = false;
  const shadows = new Map<number, HTMLCanvasElement>();

  function resize(width: number, g: Geometry, family: string) {
    phone = g.height > 200;
    geometry = g;
    face = family;
    resolution = Math.min(2.6, width / 1000 * Math.min(2.65, devicePixelRatio * 1.18));
    canvas.width = Math.round(1480 * resolution);
    canvas.height = Math.round((phone ? 1000 : 510) * resolution);
  }
  function gradient(x: number, y: number, w: number, h: number, stops: Stop[]) {
    const paint = ctx.createLinearGradient(x, y, x + w, y + h);
    for (const [pos, color] of stops) paint.addColorStop(pos, color);
    return paint;
  }
  function polygon(fill: Paint, ...points: number[]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function box(fill: Paint, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  function coat(paint: Paint, alpha = 1) {
    ctx.globalAlpha = alpha;
    box(paint, -210, -500, 1700, 1000);
    ctx.globalAlpha = 1;
  }
  function pool(x: number, y: number, rx: number, ry: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const paint = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    paint.addColorStop(0, color);
    paint.addColorStop(1, color.slice(0, 7) + "00");
    box(paint, -1, -1, 2, 2);
    ctx.restore();
  }

  // Cache the penumbra at each foot. Near the front edge the light is
  // occluded almost completely, with a longer falloff away from the key.
  function footprint(w: number, d: number) {
    const cached = shadows.get(w);
    if (cached) return cached;
    const tile = document.createElement("canvas");
    tile.width = (w + 6 * d) * 2;
    tile.height = 6 * d;
    const surface = tile.getContext("2d")!;
    const pixels = surface.createImageData(tile.width, tile.height);
    for (let row = 0; row < tile.height; row++) {
      const y = row / 2 - 2 * d;
      const dy = Math.max(0, y * 2.8, (-y - d * .72) * 2.2) / d;
      for (let col = 0; col < tile.width; col++) {
        const x = col / 2 - d;
        const dx = Math.max(0, -x * 2.8, (x - w + y * .9) * .79) / d;
        const distance = dx * dx + dy * dy;
        const contact = 165 * Math.exp(-distance * 17);
        const cast = 86 * Math.exp(-distance * .78);
        const i = (row * tile.width + col) * 4;
        pixels.data[i] = 20;
        pixels.data[i + 1] = 19;
        pixels.data[i + 2] = 24;
        pixels.data[i + 3] = contact + cast;
      }
    }
    surface.putImageData(pixels, 0, 0);
    shadows.set(w, tile);
    return tile;
  }

  function shadow(x: number, y: number, w: number, d: number, bounce: string) {
    pool(x + w * .5 + d * 2.2, y - d * .75, w * .84 + d * 4.8, d * 1.8, "#1d1f2942");
    pool(x + w * .5, y, w * .78 + d * 1.2, d * 1.06, bounce);
    pool(x + w * .51 + d * .56, y - d * .32, w * .86 + d * 1.19, d * 1.21, "#17151c94");
    ctx.drawImage(footprint(w, d), x - d, y - 2 * d, w + 6 * d, 3 * d);
  }

  function steel(g: Geometry) {
    const { post: x, radius: r, height: h, depth } = g;
    ctx.save();
    ctx.translate(x, -depth * .25);
    const curve = depth * .41;
    const top = -h - depth * .23;
    pool(r * .32, -2, r * 2.7, depth * 1.24, "#171a2190");
    pool(0, curve * .27, r * 1.4, curve * 1.45, "#0e0d10ea");
    ctx.beginPath();
    ctx.ellipse(0, 1, r, curve, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#2b2928";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r, top);
    ctx.lineTo(r, top);
    ctx.lineTo(r, 0);
    ctx.ellipse(0, 0, r, curve, 0, 0, Math.PI);
    ctx.clip();
    coat(gradient(-r, 0, 2 * r, 0, [
      [0, "#4b4e4f"], [.015, "#949695"], [.055, "#7d8080"], [.12, "#aeafad"],
      [.245, "#e9e9e6"], [.30, "#fcfcf9"], [.39, "#d4d4d0"], [.5, "#a4a5a3"],
      [.69, "#666764"], [.755, "#474845"], [.85, "#363837"], [.915, "#515354"],
      [.965, "#8c8e8b"], [.992, "#606463"], [1, "#272a2a"],
    ]));
    coat(materials.lathe);
    coat(materials.grain, .28);
    coat(gradient(0, top, 0, h, [
      [0, "#0f0d0ac9"], [.1, "#2b211950"], [.31, "#47433713"], [.72, "#e2d5c40e"],
      [.88, "#3736340a"], [.982, "#1c1b1939"], [1, "#00000055"],
    ]));
    for (const y of [top + 11, -4, -1.5]) {
      ctx.beginPath();
      ctx.ellipse(0, y, r, curve, 0, 0, Math.PI);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#1513107d";
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, y + 1, r, curve, 0, 0, Math.PI);
      ctx.strokeStyle = "#ffffff66";
      ctx.stroke();
    }
    ctx.restore();
  }

  function stamp(w: number, h: number, small: boolean, result: string) {
    const size = phone ? 28 : 13;
    const left = small ? w * .11 : w * .075;
    const base = h - (phone ? 26 : 17);
    ctx.font = `720 ${size}px ${face}`;
    ctx.letterSpacing = ".01em";
    ctx.fillStyle = small ? "#291606" : "#f2f6ff";
    ctx.fillText(small ? "SMALL" : "BIG", left, base - size, w - 2 * left);
    ctx.fillText("MODEL", left, base, w - 2 * left);
    if (result) {
      ctx.font = `650 ${size * 1.35}px ${face}`;
      ctx.letterSpacing = "-.035em";
      ctx.fillText(result, left, phone ? 75 : 41, w - 2 * left);
    }
  }

  function cobalt(g: Geometry, p: Pose, reveal: boolean) {
    const { wide: w, depth: d } = g;
    const h = g.height - p.drop * (1 - p.shift);
    const r = d * .14;
    ctx.save();
    ctx.translate(p.bigX, -h);
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(d, -d * .65);
    ctx.lineTo(w + d - r, -d * .65);
    ctx.quadraticCurveTo(w + d, -d * .65, w + d, -d * .65 + r);
    ctx.lineTo(w + d, h - d * .65);
    ctx.lineTo(w, h);
    ctx.lineTo(r, h);
    ctx.quadraticCurveTo(0, h, 0, h - r);
    ctx.clip();
    coat(gradient(w, 0, d, 0, [[0, "#142ca0"], [.42, "#112785"], [1, "#0e2279"]]));
    polygon("#577aea", 0, 1, d, -d * .65, w + d, -d * .65, w, 1);
    coat(materials.grain, .4);
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, r);
    ctx.clip();
    coat(gradient(0, 0, w * 1.2, h * .77, [
      [0, "#3866ec"], [.36, "#2252de"], [.74, "#1641cb"], [1, "#0d33ad"],
    ]));
    coat(gradient(0, 0, 0, h, [
      [0, "#000b2700"], [.59, "#12277300"], [.96, "#00185523"], [1, "#040a2877"],
    ]));
    pool(w, h * .72, d * 1.6, h * .61, "#5120ad33");
    coat(materials.grain, .68);
    box(gradient(0, 0, r, 0, [[0, "#ccdcff87"], [1, "#ccdcff00"]]), 0, 0, r, h);
    box(gradient(w - r, 0, r, 0, [[0, "#152a7900"], [1, "#081c69b2"]]), w - r, 0, r, h);
    box(gradient(0, 0, 0, r, [[0, "#ffffff8c"], [1, "#ffffff00"]]), 0, 0, w, r);
    if (p.shift < 1) {
      coat(gradient(0, 0, 0, h * .54, [
        [0, "#03081cdc"], [.09, "#020d357e"], [.42, "#0a1c5329"], [1, "#0a174900"],
      ]), 1 - p.shift);
    }
    stamp(w, h, false, reveal ? pct(big.after.score) : "");
    ctx.restore();
  }

  function sponge(g: Geometry, p: Pose, reveal: boolean) {
    const { slim: w, height, depth } = g;
    const { smallHeight: h, firm: f, lean, slide } = p;
    // Incompressible material. Width and depth each take a square root
    // of the displaced volume. The ends are held by friction.
    const expansion = Math.sqrt(height / h) - 1;
    const bulge = w * expansion * .68;
    const r = depth * mix(.4, .12, f);
    const d = depth * (1 + expansion);
    const lift = Math.tan(lean) * w / 2;
    ctx.save();
    ctx.translate(p.smallX - slide * depth * .64, -h + slide * depth);
    ctx.beginPath();
    ctx.moveTo(w - r, lift);
    ctx.lineTo(w + d - r, lift - d * .65);
    ctx.quadraticCurveTo(w + d, lift - d * .65, w + d, lift - d * .65 + r);
    ctx.bezierCurveTo(w + d + bulge, h * .25, w + d + bulge, h * .66, w + d, h - d * .65 - r);
    ctx.quadraticCurveTo(w + d, h - d * .65, w + d - r, h - d * .65 + r * .52);
    ctx.lineTo(w - r * .48, h);
    ctx.lineTo(w / 2, h - 1);
    ctx.lineTo(w / 2, 0);
    ctx.fillStyle = gradient(w, 0, d + bulge, 0, [
      [0, "#b62e07"], [.38, "#dc3b08"], [.92, "#cf3504"], [1, "#fe580b"],
    ]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    coat(materials.foam, (1 - f) * .73);
    ctx.restore();
    polygon("#ff9547", r * .4, -lift + r * .35, d, -lift - d * .65, w + d - r, lift - d * .65,
      w - r * .5, lift + r * .45, w / 2, r);
    ctx.save();
    ctx.clip();
    ctx.scale(1, .63);
    coat(materials.foam, (1 - f) * .65);
    ctx.restore();

    ctx.beginPath();
    const end = bulge * .19;
    ctx.moveTo(r, -lift);
    ctx.lineTo(w - r, lift);
    ctx.quadraticCurveTo(w + end, lift, w + end, r + lift);
    ctx.bezierCurveTo(w + bulge, h * .36, w + bulge, h * .67, w + end, h - r);
    ctx.quadraticCurveTo(w + end, h, w - r, h);
    ctx.lineTo(r, h);
    ctx.quadraticCurveTo(-end, h, -end, h - r);
    ctx.bezierCurveTo(-bulge, h * .68, -bulge, h * .34, -end, -lift + r);
    ctx.quadraticCurveTo(-end, -lift, r, -lift);
    ctx.closePath();
    ctx.clip();
    coat(gradient(-bulge, 0, w + bulge * 2, 0, [
      [0, "#ff9d41"], [.09, "#ff721a"], [.56, "#ff6110"], [.87, "#ff5406"], [1, "#cc3603"],
    ]));
    ctx.save();
    ctx.scale(1 + expansion, h / height);
    coat(materials.foam, .88);
    ctx.restore();
    coat(materials.grain, .56);
    if (f > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w, h * (1 - f) - (f === 1 ? 12 : 0), 3 * w, 2 * h);
      ctx.clip();
      coat(gradient(0, 0, w, 0, [
        [0, "#ff853a"], [.04, "#ffb465"], [.08, "#ff6610"], [.64, "#ff5500"], [.97, "#f44002"], [1, "#bf3400"],
      ]));
      coat(materials.grain, .3);
      if (f < 1) {
        coat(gradient(0, h * (1 - f), 0, h * .16, [[0, "#ffdc7cc9"], [.11, "#ffae41bf"], [1, "#ff640000"]]));
      }
      ctx.restore();
    }
    coat(gradient(0, 0, 0, h, [[0, "#ffedac6b"], [.05, "#fffff000"], [.72, "#6d130000"], [1, "#6d130048"]]));
    if (p.shift > 0) {
      ctx.save();
      ctx.rotate(lean);
      coat(gradient(0, -lift, 0, h * .46, [[0, "#311606e0"], [.17, "#78240580"], [1, "#a63d0600"]]), p.shift);
      ctx.restore();
    }
    stamp(w, h, true, reveal ? pct(p.trained ? student.after.score : student.before.score) : "");
    ctx.restore();
  }

  function concrete(g: Geometry, p: Pose) {
    const { post, height, thick: t, beam: w, depth: d } = g;
    ctx.save();
    ctx.translate(post, -height);
    ctx.rotate(p.angle);
    ctx.translate(-post, -t + 2);
    polygon("#8a8882", w - .5, 0, w + d, -d * .66, w + d, t - d * .66, w - .5, t);
    ctx.save();
    ctx.clip();
    coat(materials.cement, .32);
    ctx.restore();
    polygon("#dadad3", 0, .5, d, -d * .66, w + d, -d * .66, w, .5);
    ctx.save();
    ctx.clip();
    coat(materials.cement, .38);
    // Contact of the type on the upper plane.
    for (const [x, length] of (phone ? [[20, 365], [425, 318]] : [[23, 205], [241, 228], [489, 176], [674, 143]])) {
      pool(x + length * .56, -d * .34, length * .65, d * .29, "#1e191699");
    }
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(0, -.4, w, t, 1);
    ctx.clip();
    coat(materials.cement);
    coat(gradient(0, 0, w, t, [[0, "#fffefb42"], [.41, "#fffcec05"], [1, "#30291f25"]]));
    coat(gradient(0, 0, 0, t, [
      [0, "#fffef890"], [.035, "#fffef800"], [.94, "#14110800"], [1, "#18120751"],
    ]));
    pool(post, t, g.radius * 1.7, t * .18, "#201c161d");
    ctx.restore();
  }

  function paint(p: Pose) {
    const g = geometry;
    const { depth: d, post, radius, wide, slim, beam } = g;
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(resolution, 0, 0, resolution, 240 * resolution, canvas.height - 100 * resolution);
    ctx.scale(p.scale, p.scale);
    pool(beam * .55, -d * .52, beam * .7, d * 3.7, "#26262a1f");
    pool(beam * .62, -d * 1.64, beam * .68, d * 2.31, "#24252e21");
    pool(post + radius * .9, -d * .94, radius * 2.72, d * 1.3, "#23242a45");
    shadow(p.bigX, 0, wide, d, "#264cac36");
    shadow(p.smallX - p.slide * d * .64, p.slide * d, slim, d, "#ff662e50");
    steel(g);
    cobalt(g, p, p.reveal);
    sponge(g, p, p.reveal);
    concrete(g, p);
  }
  return { resize, paint };
}
