// Dive scene: a short pixel-art strip of water above a seabed. Two fish swim
// back and forth, turning at each end; seaweed sways, light shimmers and a few
// bubbles drift up. Pure decoration: it loops forever and uses no data.
//
// The water is drawn on the same grid of PX-sized art pixels as the rest: a few
// bands of colour whose edges are slow pixel waves, dithered where they meet,
// each band drifting sideways (neighbours in opposite directions), with stepped
// light rays on top. Bubbles stay round.

import { n, random, sprite, svgDoc } from "./svg.mjs";

const W = 840;
const H = 84;
const PX = 3; // size of one art pixel
const SAND = H - 14; // top of the sand

// The waves between the water's bands repeat every WAVE pixels (a multiple of PX).
const WAVE = 240;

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
    // Rays also widen and narrow a little, fanning from where they meet the surface.
    `.breathe{transform-box:fill-box;transform-origin:50% 0;animation:breathe ease-in-out infinite alternate}`,
    `@keyframes breathe{from{transform:scaleX(.95)}to{transform:scaleX(1.05)}}`,
    `.weed{transform-box:fill-box;transform-origin:50% 100%;animation:sway ease-in-out infinite alternate}`,
    `@keyframes sway{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}`,
    `.bob{animation:bob ease-in-out infinite alternate}`,
    `@keyframes bob{from{transform:translateY(-2px)}to{transform:translateY(2px)}}`,
    `.bub{fill:none;stroke:#d8f3ff;stroke-width:1;animation:rise ease-in infinite}`,
    `@keyframes rise{0%{transform:translate(0,0);opacity:0}15%{opacity:.8}100%{transform:translate(var(--dx),var(--dy));opacity:0}}`,
    `@keyframes drift{from{transform:translateX(0)}to{transform:translateX(-${WAVE}px)}}`,
    `.glint{opacity:0;animation:glint ease-in-out infinite}`,
    `@keyframes glint{0%,100%{opacity:0}50%{opacity:.6}}`,
  ];

  const defs = `<clipPath id="frame"><rect width="${W}" height="${H}" rx="8"/></clipPath>`;
  let body = `<defs>${defs}</defs><g clip-path="url(#frame)" class="px">`;

  // Water: the top colour fills it all; each band below is drawn over it from its
  // wavy top edge down. The waves repeat every WAVE pixels, so drifting a band by
  // WAVE (one art pixel at a time, very slowly) loops without a seam.
  body += `<rect width="${W}" height="${SAND}" fill="${WATER[0]}"/>`;
  // (The waves have their own random numbers, so the rest of the scene keeps its layout.)
  const waveRnd = random(7);
  const rows = Math.ceil(SAND / PX);
  const bandRows = rows / WATER.length;
  for (let i = 1; i < WATER.length; i++) {
    const base = Math.round(i * bandRows);
    const phase = waveRnd() * Math.PI * 2;
    const tilt = waveRnd() * Math.PI * 2;
    // The edge's row in each column: two waves, one twice as long as the other.
    const edge = (col) => {
      const a = (2 * Math.PI * col * PX) / WAVE;
      return base + Math.round(1.2 * Math.sin(a + phase) + 0.8 * Math.sin(2 * a + tilt));
    };
    const cols = (W + WAVE) / PX + 1;
    let band = `M0 ${SAND}`;
    let dither = "";
    for (let c = 0; c < cols; c++) {
      const y = edge(c) * PX;
      band += `V${y}h${PX}`;
      // The band above reaches down into this one through every other pixel.
      if (c % 2 === 0) dither += `M${c * PX} ${y}h${PX}v${PX}h-${PX}z`;
    }
    band += `V${SAND}z`;
    // Neighbouring bands drift opposite ways, each at its own unhurried pace.
    const seconds = n(70 + waveRnd() * 50);
    const style = `animation:drift ${seconds}s steps(${WAVE / PX}) infinite${i % 2 ? " reverse" : ""};animation-delay:-${n(waveRnd() * seconds)}s`;
    body += `<g style="${style}"><path d="${band}" fill="${WATER[i]}"/><path d="${dither}" fill="${WATER[i - 1]}"/></g>`;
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

  // Light rays from the surface: stairs of faint pixels, fading with depth.
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 140 + rnd() * 60;
    const w = Math.round((18 + rnd() * 20) / PX);
    const shimmer = `animation-duration:${n(3 + rnd() * 3)}s;animation-delay:-${n(rnd() * 4)}s`;
    const drift = (24 + rnd() * 20) / SAND; // sideways per pixel of depth
    let ray = "";
    for (let r = 0; r * PX < SAND; r++) {
      const y = r * PX;
      const left = Math.round((x + drift * y) / PX) * PX;
      const width = Math.max(1, Math.round(w * (1 - (0.5 * y) / SAND))) * PX;
      const opacity = n(0.2 * (1 - y / SAND) ** 1.3);
      if (opacity > 0.01) ray += `<rect x="${left}" y="${y}" width="${width}" height="${PX}" opacity="${opacity}"/>`;
    }
    const breathe = `animation-duration:${n(7 + waveRnd() * 6)}s;animation-delay:-${n(waveRnd() * 13)}s`;
    body += `<g class="breathe" style="${breathe}"><g class="ray" fill="#e8fbff" style="${shimmer}">${ray}</g></g>`;
  }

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
