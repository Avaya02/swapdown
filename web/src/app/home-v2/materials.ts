// Small, repeatable surface samples. All the lighting, contact patches and
// silhouettes are drawn separately so they respond to the load.
export function makeMaterials(context: CanvasRenderingContext2D) {
  let seed = 418;
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  function tile(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    const surface = document.createElement("canvas");
    surface.width = w;
    surface.height = h;
    const ctx = surface.getContext("2d")!;
    paint(ctx);
    const pattern = context.createPattern(surface, "repeat")!;
    pattern.setTransform(new DOMMatrix().scale(0.45));
    return pattern;
  }

  // Pits have a dark upper lip and a lit lower rim. A few large voids break
  // up the fine grain of the cement and the open cells of the sponge.
  function pits(ctx: CanvasRenderingContext2D, count: number, sponge: boolean) {
    for (let i = 0; i < count; i++) {
      const x = random() * ctx.canvas.width;
      const y = random() * ctx.canvas.height;
      const r = sponge ? 0.55 + random() ** 2 * 2.65 : 0.48 + random() ** 6 * 3.85;
      const stretch = 0.55 + random() * 0.5;
      ctx.globalAlpha = (0.15 + random() * 0.65) * (sponge ? 0.6 : 0.95);
      ctx.fillStyle = sponge ? "#ffd882" : "#fffef5";
      ctx.beginPath();
      ctx.ellipse(x + 0.28 * r, y + 0.55 * r, r, stretch * r, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = sponge ? "#a62a06" : "#5d584f";
      ctx.beginPath();
      ctx.ellipse(x, y, r, stretch * r, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = sponge ? "#ff7817" : "#a6a199";
      ctx.beginPath();
      ctx.ellipse(x + r * 0.26, y + r * 0.25, r * 0.74, stretch * r * 0.67, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const cement = tile(1024, 256, (ctx) => {
    const { width, height } = ctx.canvas;
    const surface = ctx.createImageData(width, height);
    const field = new Float32Array(width * height);
    for (const size of [128, 64, 32, 16, 8, 4, 2, 1]) {
      const stride = width / size;
      const rows = height / size;
      const noise = Float32Array.from({ length: stride * rows }, () => random() - .5);
      for (let y = 0; y < height; y++) {
        const a = Math.floor(y / size) * stride, b = (a + stride) % noise.length;
        const v = y / size % 1;
        for (let x = 0; x < width; x++) {
          const l = Math.floor(x / size), r = (l + 1) % stride;
          const u = x / size % 1;
          const n = (noise[a + l] * (1 - u) + noise[a + r] * u) * (1 - v) +
            (noise[b + l] * (1 - u) + noise[b + r] * u) * v;
          field[y * width + x] += n * (size <= 2 ? 27 : 14);
        }
      }
    }
    for (let i = 0; i < field.length; i++) {
      const n = 188 + field[i] + (field[i] - (field[i - width] || field[i])) * 0.55;
      surface.data.set([n + 4, n + 2, n - 4, 255], i * 4);
    }
    ctx.putImageData(surface, 0, 0);
    pits(ctx, 1400, false);
  });
  const foam = tile(384, 512, ctx => pits(ctx, 15400, true));
  const grain = tile(448, 448, ctx => {
    const surface = ctx.createImageData(448, 448);
    for (let i = 0; i < surface.data.length; i += 4) {
      const c = random() < .52 ? 0 : 255;
      surface.data.set([c, c, c, random() * 52], i);
    }
    ctx.putImageData(surface, 0, 0);
  });
  const lathe = tile(512, 512, ctx => {
    for (let y = 0; y < 512; y++) {
      ctx.fillStyle = random() > .52 ? "#fff" : "#181516";
      ctx.globalAlpha = random() * .145;
      ctx.fillRect(0, y, 512, 1);
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = random() * .17;
        ctx.fillRect(random() * 512, y, random() * 54, 1);
      }
    }
  });
  return { cement, foam, grain, lathe };
}
