// Dive scene: a short pixel-art strip of water above a seabed. Two fish swim
// back and forth, turning at each end; seaweed sways, light shimmers and a few
// bubbles drift up. Pure decoration: it loops forever and uses no data.
//
// The water is drawn on the same grid of PX-sized art pixels as the rest: a few
// bands of colour whose edges are pixel waves that glide and heave slowly,
// dithered where they meet, with a drifting surface and stepped light rays on
// top. Bubbles stay round.

import { n, random, sprite, svgDoc } from "./svg.mjs";

const W = 840;
const H = 84;
const PX = 3; // size of one art pixel
const SAND = H - 14; // top of the sand

// The light along the surface repeats every WAVE pixels (a multiple of PX).
const WAVE = 240;

// The two layers of each band between the water's colours roll with these wave
// lengths (multiples of 2 * PX, so their every-other-pixel dither loops too).
const WAVE_LENGTHS = [[240, 168], [210, 150], [252, 180], [168, 240], [228, 162]];
// How far (in pixels) each layer rises above and sinks below its resting place.
const HEAVE = 5;

// The water, from the surface down to the sand.
// Neighbouring bands are close in colour, so they blend into each other.
const WATER = ["#1479a8", "#12709d", "#106792", "#0e5e86", "#0c557b", "#0a4c70"];

const PALETTE = {
  O: "#ff8c3a", // orange fish
  W: "#fff4e6", // its stripe
  t: "#ffd23f", // yellow fish
  T: "#e0a800", // its fins
  E: "#111111", // eyes
  P: "#ff6f91", // coral
  p: "#d94f73",
  C: "#ffb347", // coral 2
  g: "#2e8b57", // seaweed
  h: "#3fae6a",
  R: "#3b4a5a", // rock
  r: "#516374",
};

// Sprites. The fish face right.
const FISH_ORANGE = ["...OOO...", "O.OOOWOE.", "OOOOOWOOO", "O.OOOWOO.", "...OOO..."];
const FISH_YELLOW = ["...tt..", "T.tttt.", "ttttttE", "T.tttt.", "...tt.."];
const CORAL_PINK = ["P.P..P", "P.P.PP", "PPPPp.", ".PPp..", "..Pp.."];
const CORAL_ORANGE = [".C.C.", "CC.CC", ".CCC.", "..C.."];
const ROCK = ["..rrrr...", ".rRRRRrr.", "RRRRRRRRR"];

export function renderDive() {
  const rnd = random(42);
  const css = [
    `.px{shape-rendering:crispEdges}`,
    `.ray{animation:ray ease-in-out infinite alternate}`,
    `@keyframes ray{from{opacity:.35}to{opacity:1}}`,
    // Rays also narrow and widen by an art pixel on each side, slowly, back and
    // forth: the outer pixels fade in and out smoothly rather than switching.
    `.narrow,.widen{animation:ease-in-out infinite alternate}`,
    `.narrow{animation-name:narrow}`,
    `@keyframes narrow{0%{opacity:0}50%,100%{opacity:1}}`,
    `.widen{animation-name:widen}`,
    `@keyframes widen{0%,50%{opacity:0}100%{opacity:1}}`,
    `.weed{transform-box:fill-box;transform-origin:50% 100%;animation:sway ease-in-out infinite alternate}`,
    `@keyframes sway{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}`,
    `.bob{animation:bob ease-in-out infinite alternate}`,
    `@keyframes bob{from{transform:translateY(-2px)}to{transform:translateY(2px)}}`,
    `.bub{fill:none;stroke:#d8f3ff;stroke-width:1;animation:rise ease-in infinite}`,
    `@keyframes rise{0%{transform:translate(0,0);opacity:0}15%{opacity:.8}100%{transform:translate(var(--dx),var(--dy));opacity:0}}`,
    `@keyframes drift{from{transform:translateX(0)}to{transform:translateX(-${WAVE}px)}}`,
    `@keyframes roll{to{transform:translateX(var(--roll))}}`,
    `@keyframes heave{from{transform:translateY(-${HEAVE}px)}to{transform:translateY(${HEAVE}px)}}`,
    `.glint{opacity:0;animation:glint ease-in-out infinite}`,
    `@keyframes glint{0%,100%{opacity:0}50%{opacity:.6}}`,
  ];

  const defs = `<clipPath id="frame"><rect width="${W}" height="${H}" rx="8"/></clipPath>`;
  let body = `<defs>${defs}</defs><g clip-path="url(#frame)" class="px">`;

  // Water: the top colour fills it all, and each band below is drawn over it. A
  // band is two layers of its colour with wavy tops, gliding opposite ways and
  // rising and sinking out of step, so where they overlap the edge keeps changing
  // shape. Each layer's top row is only every other pixel, dithering the band
  // into the one above.
  body += `<rect width="${W}" height="${SAND}" fill="${WATER[0]}"/>`;
  // (The waves have their own random numbers, so the rest of the scene keeps its layout.)
  const waveRnd = random(7);
  const rows = Math.ceil(SAND / PX);
  const bandRows = rows / WATER.length;
  // A layer: its top edge in each column, repeating every `period` pixels, drawn
  // wide enough to roll by one period and loop without a seam.
  const layer = (period, edge) => {
    const cols = (W + period) / PX;
    let solid = `M0 ${SAND + HEAVE * 2}`;
    let dither = "";
    let last = null;
    for (let c = 0; c < cols; c++) {
      const y = edge(c);
      // Level stretches are one step.
      let run = 1;
      while (c + run < cols && edge(c + run) === y) run++;
      solid += `V${(y + 1) * PX}h${run * PX}`;
      for (let d = c; d < c + run; d++) {
        if (d % 2 === 0) continue;
        dither += last === null ? `M${d * PX} ${y * PX}` : `m${PX * 2} ${(y - last) * PX}`;
        dither += `h${PX}v${PX}h-${PX}z`;
        last = y;
      }
      c += run - 1;
    }
    return `${solid}V${SAND + HEAVE * 2}z${dither}`;
  };
  for (let i = 1; i < WATER.length; i++) {
    const base = Math.round(i * bandRows);
    const phaseA = waveRnd() * Math.PI * 2;
    const phaseB = waveRnd() * Math.PI * 2;
    const pace = waveRnd();
    const offset = waveRnd();
    const [longA, longB] = WAVE_LENGTHS[i - 1];
    const sine = (c, period, phase) => Math.sin((2 * Math.PI * c * PX) / period + phase);
    const a = layer(longA, (c) => base + Math.round(1.3 * sine(c, longA, phaseA) + 0.5 * sine(2 * c, longA, phaseA * 2)));
    const b = layer(longB, (c) => base + 1 + Math.round(1.1 * sine(c, longB, phaseB)));
    // Slowly: one layer glides an art pixel in 4.5 to 6 seconds, the other in 5 to 6.5.
    const secondsA = (longA / PX) * (4.5 + pace * 1.5);
    const secondsB = (longB / PX) * (5 + (1 - pace) * 1.5);
    const roll = (period, seconds, start, reverse) =>
      `--roll:-${period}px;animation:roll ${n(seconds)}s linear infinite${reverse ? " reverse" : ""};animation-delay:-${n(start * seconds)}s`;
    // Each layer also rises and sinks, the two out of step, so the crests of one
    // swell while the other's settle. Sinking (or rising) takes 6 to 9.5 seconds.
    const heaveA = 6 + i * 0.5;
    const heaveB = 7 + i * 0.6;
    const heave = (seconds, start) =>
      `animation:heave ${n(seconds)}s ease-in-out infinite alternate;animation-delay:-${n(start * seconds * 2)}s`;
    body +=
      `<g fill="${WATER[i]}">` +
      `<g style="${heave(heaveA, offset)}"><path style="${roll(longA, secondsA, offset, false)}" d="${a}"/></g>` +
      `<g style="${heave(heaveB, offset + 0.5)}"><path style="${roll(longB, secondsB, 1 - offset, true)}" d="${b}"/></g></g>`;
  }

  // The surface: patches of light of uneven length along the top, drifting slowly
  // like the bands, and a scatter of glints just under it that twinkle one by one.
  let surface = "";
  const cols = (W + WAVE) / PX;
  const shine = (c) => {
    const a = (2 * Math.PI * c * PX) / WAVE;
    return Math.sin(a + 1.3) + 0.7 * Math.sin(3 * a + 0.4) + 0.4 * Math.sin(5 * a + 2.1);
  };
  for (let c = 0; c < cols; c++) {
    const v = shine(c);
    if (v > -0.2) surface += `M${c * PX} 0h${PX}v${PX}h-${PX}z`;
    // Where the light is brightest it reaches a pixel deeper.
    if (v > 1.1) surface += `M${c * PX} ${PX}h${PX}v${PX}h-${PX}z`;
  }
  const surfaceSeconds = n(90 + waveRnd() * 30);
  body += `<g style="animation:drift ${surfaceSeconds}s steps(${WAVE / PX}) infinite"><path d="${surface}" fill="#7fd6f5" opacity=".45"/></g>`;
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(waveRnd() * (W / PX)) * PX;
    const y = (1 + Math.floor(waveRnd() * 2)) * PX;
    const seconds = n(2.5 + waveRnd() * 3);
    body += `<rect class="glint" x="${x}" y="${y}" width="${PX}" height="${PX}" fill="#bfefff" style="animation-duration:${seconds}s;animation-delay:-${n(waveRnd() * seconds)}s"/>`;
  }

  // Light rays from the surface: stairs of faint pixels, fading with depth (one
  // mask, row by row, fades them all).
  let depth = "";
  for (let r = 0; r * PX < SAND; r++) {
    depth += `<rect y="${r * PX}" width="${W}" height="${PX}" fill="#fff" opacity="${n(0.2 * (1 - (r * PX) / SAND) ** 1.3)}"/>`;
  }
  body += `<defs><mask id="depth">${depth}</mask></defs><g mask="url(#depth)" fill="#e8fbff">`;
  const px = (x, y, width = PX) => `M${x} ${y}h${width}v${PX}h-${width}z`;
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 140 + rnd() * 60;
    const w = Math.round((18 + rnd() * 20) / PX);
    const shimmer = `animation-duration:${n(3 + rnd() * 3)}s;animation-delay:-${n(rnd() * 4)}s`;
    const drift = (24 + rnd() * 20) / SAND; // sideways per pixel of depth
    // Each row: the middle of the ray, its outer pixel on each side (hidden when
    // the ray is narrow) and one more pixel on each side (shown when it is wide).
    let core = "";
    let edges = "";
    let fringe = "";
    for (let r = 0; r * PX < SAND; r++) {
      const y = r * PX;
      const left = Math.round((x + drift * y) / PX) * PX;
      const width = Math.max(1, Math.round(w * (1 - (0.5 * y) / SAND))) * PX;
      if (width > PX * 2) {
        core += px(left + PX, y, width - PX * 2);
        edges += px(left, y) + px(left + width - PX, y);
      } else core += px(left, y, width);
      fringe += px(left - PX, y) + px(left + width, y);
    }
    const breathe = `animation-duration:${n(7 + waveRnd() * 6)}s;animation-delay:-${n(waveRnd() * 13)}s`;
    body +=
      `<g class="ray" style="${shimmer}"><path d="${core}"/>` +
      `<path class="narrow" style="${breathe}" d="${edges}"/><path class="widen" style="${breathe}" d="${fringe}"/></g>`;
  }
  body += `</g>`;

  // Seabed: sand, rocks, coral and seaweed.
  body += `<rect y="${SAND}" width="${W}" height="${H - SAND}" fill="#c9a96e"/><rect y="${SAND}" width="${W}" height="2" fill="#ddc28d"/>`;
  for (let i = 0; i < 60; i++) {
    body += `<rect class="px" x="${Math.floor(rnd() * W)}" y="${SAND + 4 + Math.floor(rnd() * (H - SAND - 6))}" width="2" height="2" fill="#b08d55"/>`;
  }
  const place = (art, x) => `<g class="px" transform="translate(${x},${SAND - art.length * PX + 2})">${sprite(art, PALETTE, PX)}</g>`;
  for (let x = 40; x < W; x += 100 + Math.floor(rnd() * 90)) {
    const kind = rnd();
    body += place(kind < 0.3 ? ROCK : kind < 0.65 ? CORAL_PINK : CORAL_ORANGE, x);
  }
  for (let x = 14; x < W; x += 50 + Math.floor(rnd() * 70)) {
    const height = 5 + Math.floor(rnd() * 6);
    const rows = Array.from({ length: height }, (_, i) => (i % 3 === 0 ? "h." : i % 3 === 1 ? ".g" : "g."));
    body += `<g class="weed" style="animation-duration:${n(2.2 + rnd() * 1.8)}s;animation-delay:-${n(rnd() * 3)}s">${place(rows, x)}</g>`;
  }

  // A few bubbles drifting up from the seabed.
  for (let i = 0; i < 6; i++) {
    body += `<circle class="bub" cx="${n(rnd() * W)}" cy="${SAND}" r="${n(1.2 + rnd() * 1.5)}" style="--dx:${n(rnd() * 10 - 5)}px;--dy:-${SAND}px;animation-duration:${n(4 + rnd() * 4)}s;animation-delay:-${n(rnd() * 8)}s"/>`;
  }

  // Two fish swimming back and forth. Each lap goes out and back, easing
  // into the turn, and the fish flips to face the way it is going.
  const fish = [
    { art: FISH_ORANGE, y: 22, from: 40, to: W - 120, lap: 26, delay: 0 },
    { art: FISH_YELLOW, y: 42, from: 160, to: W - 40, lap: 20, delay: 7 },
  ];
  fish.forEach((f, i) => {
    const w = f.art[0].length * PX;
    css.push(
      `@keyframes lap${i}{0%{transform:translateX(${f.from}px)}50%{transform:translateX(${f.to - w}px)}100%{transform:translateX(${f.from}px)}}`,
      `@keyframes face${i}{0%{transform:none}50%{transform:scaleX(-1)}}`,
      `.lap${i}{animation:lap${i} ${f.lap}s ease-in-out infinite;animation-delay:-${f.delay}s}`,
      `.face${i}{transform-box:fill-box;transform-origin:50% 50%;animation:face${i} ${f.lap}s step-end infinite;animation-delay:-${f.delay}s}`,
    );
    body +=
      `<g class="lap${i}"><g transform="translate(0,${f.y})"><g class="bob" style="animation-duration:${n(1.3 + rnd())}s">` +
      `<g class="px face${i}">${sprite(f.art, PALETTE, PX)}</g></g></g></g>`;
  });

  body += `</g>`;
  return svgDoc(W, H, css.join(""), body, "Pixel-art underwater strip with two fish swimming above a seabed of coral and seaweed");
}
