// The README's dive strip (widgets/dive.mjs), redrawn on a canvas of any size for the terminal's
// `dive` game: the same water, surface, light rays, seabed and fish, in the same pixel art and
// moving the same way. Things are laid out with the strip's own random numbers, so the seabed
// repeats the strip's, tile after tile, as it scrolls by.

export const PX = 3; // one art pixel
export const SAND_HEIGHT = 14;
const TILE = 840; // the strip's width: the seabed, rays and glints repeat every TILE pixels
const WAVE = 240; // the surface's light repeats every WAVE pixels
const WAVE_LENGTHS = [[240, 168], [210, 150], [252, 180], [168, 240], [228, 162]];
const HEAVE = 5;
const WATER = ["#1479a8", "#12709d", "#106792", "#0e5e86", "#0c557b", "#0a4c70"];
const STRIP_SAND = 70; // where the strip's sand starts: the rays slant as they do there

export const PALETTE = {
  O: "#ff8c3a", W: "#fff4e6", t: "#ffd23f", T: "#e0a800", E: "#111111",
  P: "#ff6f91", p: "#d94f73", C: "#ffb347", g: "#2e8b57", h: "#3fae6a", R: "#3b4a5a", r: "#516374",
};
export const FISH = ["...OOO...", "O.OOOWOE.", "OOOOOWOOO", "O.OOOWOO.", "...OOO..."];
const CORAL_PINK = ["P.P..P", "P.P.PP", "PPPPp.", ".PPp..", "..Pp.."];
const CORAL_ORANGE = [".C.C.", "CC.CC", ".CCC.", "..C.."];
const ROCK = ["..rrrr...", ".rRRRRrr.", "RRRRRRRRR"];
// Seaweed: a zigzag two art pixels wide, as tall as it likes.
export const weed = (rows) => Array.from({ length: rows }, (_, i) => (i % 3 === 0 ? "h." : i % 3 === 1 ? ".g" : "g."));

function random(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// CSS's ease-in-out, near enough, and where an animation is at time t (seconds).
const ease = (f) => (1 - Math.cos(Math.PI * f)) / 2;
const cycle = (t, seconds, delay) => (((t + delay) / seconds) % 1 + 1) % 1;
// An `alternate` animation: 0 → 1 → 0 over two runs.
const swing = (t, seconds, delay) => {
  const f = ((((t + delay) / seconds) % 2) + 2) % 2;
  return f < 1 ? f : 2 - f;
};

/** Draws pixel art rows at (x, y). */
export function sprite(ctx, art, x, y, palette = PALETTE) {
  art.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = palette[row[c]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c * PX, y + r * PX, PX, PX);
    }
  });
}

function offscreen(width, height, ratio) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  return { canvas, ctx, width, height };
}

/**
 * The scene for a board `width` × `height` (CSS pixels; `ratio` device pixels each).
 * draw*(ctx, t, scroll): t is seconds, scroll how far the seabed has moved left.
 */
export function createScene(width, height, ratio) {
  const floor = height - SAND_HEIGHT; // top of the sand
  const rnd = random(42);
  const waveRnd = random(7);
  const tiles = Math.ceil(width / TILE) + 1;

  // ---------- Water: six bands; each edge is two wavy layers gliding and heaving ----------
  const rows = Math.ceil(floor / PX);
  const bandRows = rows / WATER.length;
  const layers = [];
  for (let i = 1; i < WATER.length; i++) {
    const base = Math.round(i * bandRows);
    const phaseA = waveRnd() * Math.PI * 2;
    const phaseB = waveRnd() * Math.PI * 2;
    const pace = waveRnd();
    const offset = waveRnd();
    const [longA, longB] = WAVE_LENGTHS[i - 1];
    const sine = (c, period, phase) => Math.sin((2 * Math.PI * c * PX) / period + phase);
    const make = (period, edge, seconds, start, reverse, heaveSeconds, heaveStart) => {
      // Drawn once, a period wider than the board, so it can glide by a period and loop.
      const img = offscreen(width + period, floor + HEAVE * 3, ratio);
      img.ctx.fillStyle = WATER[i];
      for (let c = 0; c * PX < img.width; c++) {
        const y = edge(c);
        img.ctx.fillRect(c * PX, (y + 1) * PX, PX, img.height - (y + 1) * PX);
        if (c % 2 === 1) img.ctx.fillRect(c * PX, y * PX, PX, PX); // dithered into the band above
      }
      return { img, period, seconds, delay: start * seconds, reverse, heaveSeconds, heaveDelay: heaveStart * heaveSeconds * 2 };
    };
    layers.push(
      make(longA, (c) => base + Math.round(1.3 * sine(c, longA, phaseA) + 0.5 * sine(2 * c, longA, phaseA * 2)),
        (longA / PX) * (4.5 + pace * 1.5), offset, false, 6 + i * 0.5, offset),
      make(longB, (c) => base + 1 + Math.round(1.1 * sine(c, longB, phaseB)),
        (longB / PX) * (5 + (1 - pace) * 1.5), 1 - offset, true, 7 + i * 0.6, offset + 0.5),
    );
  }

  // ---------- Surface: patches of light drifting slowly, and glints twinkling under it ----------
  const surface = offscreen(width + WAVE, PX * 2, ratio);
  surface.ctx.fillStyle = "#7fd6f5";
  for (let c = 0; c * PX < surface.width; c++) {
    const a = (2 * Math.PI * c * PX) / WAVE;
    const v = Math.sin(a + 1.3) + 0.7 * Math.sin(3 * a + 0.4) + 0.4 * Math.sin(5 * a + 2.1);
    if (v > -0.2) surface.ctx.fillRect(c * PX, 0, PX, PX);
    if (v > 1.1) surface.ctx.fillRect(c * PX, PX, PX, PX);
  }
  const surfaceSeconds = 90 + waveRnd() * 30;
  const glints = [];
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(waveRnd() * (TILE / PX)) * PX;
    const y = (1 + Math.floor(waveRnd() * 2)) * PX;
    const seconds = 2.5 + waveRnd() * 3;
    glints.push({ x, y, seconds, delay: waveRnd() * seconds });
  }

  // ---------- Light rays: stairs of faint pixels fading with depth ----------
  const rays = [];
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 140 + rnd() * 60;
    const w = Math.round((18 + rnd() * 20) / PX);
    const shimmer = { seconds: 3 + rnd() * 3, delay: rnd() * 4 };
    const drift = (24 + rnd() * 20) / STRIP_SAND;
    // Its middle, its outer pixel each side (gone when narrow), one more each side (when wide).
    const reach = Math.ceil(drift * floor) + w * PX + PX * 4;
    const parts = ["core", "edges", "fringe"].map(() => offscreen(reach, floor, ratio));
    for (let r = 0; r * PX < floor; r++) {
      const y = r * PX;
      const left = Math.round((drift * y) / PX) * PX + PX * 2;
      const wide = Math.max(1, Math.round(w * (1 - (0.5 * y) / floor))) * PX;
      const alpha = 0.2 * (1 - y / floor) ** 1.3;
      for (const p of parts) {
        p.ctx.fillStyle = "#e8fbff";
        p.ctx.globalAlpha = alpha;
      }
      if (wide > PX * 2) {
        parts[0].ctx.fillRect(left + PX, y, wide - PX * 2, PX);
        parts[1].ctx.fillRect(left, y, PX, PX);
        parts[1].ctx.fillRect(left + wide - PX, y, PX, PX);
      } else parts[0].ctx.fillRect(left, y, wide, PX);
      parts[2].ctx.fillRect(left - PX, y, PX, PX);
      parts[2].ctx.fillRect(left + wide, y, PX, PX);
    }
    const breathe = { seconds: 7 + waveRnd() * 6, delay: waveRnd() * 13 };
    rays.push({ x: Math.round(x / PX) * PX - PX * 2, parts, shimmer, breathe });
  }

  // ---------- Seabed: sand, rocks, coral and seaweed, one strip's worth per tile ----------
  const bedTop = floor - 12 * PX; // room for the tallest seaweed above the sand
  const bed = offscreen(TILE, height - bedTop, ratio);
  bed.ctx.fillStyle = "#c9a96e";
  bed.ctx.fillRect(0, floor - bedTop, TILE, SAND_HEIGHT);
  bed.ctx.fillStyle = "#ddc28d";
  bed.ctx.fillRect(0, floor - bedTop, TILE, 2);
  bed.ctx.fillStyle = "#b08d55";
  for (let i = 0; i < 60; i++) bed.ctx.fillRect(Math.floor(rnd() * TILE), floor - bedTop + 4 + Math.floor(rnd() * (SAND_HEIGHT - 6)), 2, 2);
  const sits = (art) => floor - art.length * PX + 2; // where a sprite stands on the sand
  for (let x = 40; x < TILE; x += 100 + Math.floor(rnd() * 90)) {
    const kind = rnd();
    const art = kind < 0.3 ? ROCK : kind < 0.65 ? CORAL_PINK : CORAL_ORANGE;
    sprite(bed.ctx, art, x, sits(art) - bedTop);
  }
  const weeds = [];
  for (let x = 14; x < TILE; x += 50 + Math.floor(rnd() * 70)) {
    const art = weed(5 + Math.floor(rnd() * 6));
    weeds.push({ art, x, seconds: 2.2 + rnd() * 1.8, delay: rnd() * 3 });
  }
  const bubbles = [];
  for (let i = 0; i < 6; i++) {
    bubbles.push({ x: rnd() * TILE, r: 1.2 + rnd() * 1.5, dx: rnd() * 10 - 5, seconds: 4 + rnd() * 4, delay: rnd() * 8 });
  }

  /** Seaweed swaying about its foot, as in the strip (±`angle` degrees). */
  function drawWeed(ctx, art, x, t, seconds, delay, angle = 8) {
    const w = art[0].length * PX;
    const h = art.length * PX;
    const foot = sits(art) + h;
    ctx.save();
    ctx.translate(x + w / 2, foot);
    ctx.rotate(((-angle + 2 * angle * ease(swing(t, seconds, delay))) * Math.PI) / 180);
    sprite(ctx, art, -w / 2, -h);
    ctx.restore();
  }

  const each = (scroll, fn) => {
    const start = -(((scroll % TILE) + TILE) % TILE);
    for (let k = 0; k < tiles; k++) fn(start + k * TILE);
  };

  return {
    floor,
    drawWater(ctx, t) {
      ctx.fillStyle = WATER[0];
      ctx.fillRect(0, 0, width, floor);
      for (const l of layers) {
        const f = cycle(t, l.seconds, l.delay);
        const x = -l.period * (l.reverse ? 1 - f : f);
        const y = -HEAVE + 2 * HEAVE * ease(swing(t, l.heaveSeconds, l.heaveDelay));
        ctx.drawImage(l.img.canvas, x, y, l.img.width, l.img.height);
      }
    },
    drawLight(ctx, t) {
      ctx.globalAlpha = 0.45;
      const step = Math.floor(cycle(t, surfaceSeconds, 0) * (WAVE / PX));
      ctx.drawImage(surface.canvas, -step * PX, 0, surface.width, surface.height);
      for (let k = 0; k < tiles; k++) {
        for (const g of glints) {
          const f = cycle(t, g.seconds, g.delay);
          ctx.globalAlpha = 0.6 * ease(f < 0.5 ? f * 2 : 2 - f * 2);
          ctx.fillStyle = "#bfefff";
          ctx.fillRect(g.x + k * TILE, g.y, PX, PX);
        }
        for (const ray of rays) {
          const shine = 0.35 + 0.65 * ease(swing(t, ray.shimmer.seconds, ray.shimmer.delay));
          // The outer pixels fade in as it widens: edges over the first half, fringe the second.
          const breathe = swing(t, ray.breathe.seconds, ray.breathe.delay);
          const amounts = [1, breathe < 0.5 ? ease(breathe * 2) : 1, breathe < 0.5 ? 0 : ease(breathe * 2 - 1)];
          ray.parts.forEach((p, i) => {
            if (!amounts[i]) return;
            ctx.globalAlpha = shine * amounts[i];
            ctx.drawImage(p.canvas, ray.x + k * TILE, 0, p.width, p.height);
          });
        }
      }
      ctx.globalAlpha = 1;
    },
    drawSeabed(ctx, t, scroll) {
      each(scroll, (x0) => {
        ctx.drawImage(bed.canvas, x0, bedTop, bed.width, bed.height);
        for (const w of weeds) drawWeed(ctx, w.art, x0 + w.x, t, w.seconds, w.delay);
      });
      // Bubbles drifting up from the sand.
      ctx.strokeStyle = "#d8f3ff";
      ctx.lineWidth = 1;
      each(scroll, (x0) => {
        for (const b of bubbles) {
          const f = cycle(t, b.seconds, b.delay);
          const rise = f * f; // ease-in
          ctx.globalAlpha = f < 0.15 ? (f / 0.15) * 0.8 : 0.8 * (1 - (f - 0.15) / 0.85);
          ctx.beginPath();
          ctx.arc(x0 + b.x + b.dx * rise, floor - floor * rise, b.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    },
    drawWeed,
  };
}
