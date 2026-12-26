// Dive scene: a short pixel-art strip of water above a seabed. Two fish swim
// back and forth, turning at each end; seaweed sways, light shimmers and a few
// bubbles drift up. Pure decoration: it loops forever and uses no data.

import { n, random, sprite, svgDoc } from "./svg.mjs";

const W = 840;
const H = 84;
const PX = 3; // size of one art pixel
const SAND = H - 14; // top of the sand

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
    `.weed{transform-box:fill-box;transform-origin:50% 100%;animation:sway ease-in-out infinite alternate}`,
    `@keyframes sway{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}`,
    `.bob{animation:bob ease-in-out infinite alternate}`,
    `@keyframes bob{from{transform:translateY(-2px)}to{transform:translateY(2px)}}`,
    `.bub{fill:none;stroke:#d8f3ff;stroke-width:1;animation:rise ease-in infinite}`,
    `@keyframes rise{0%{transform:translate(0,0);opacity:0}15%{opacity:.8}100%{transform:translate(var(--dx),var(--dy));opacity:0}}`,
  ];

  let body =
    `<defs><linearGradient id="water" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#1279a8"/><stop offset="1" stop-color="#083d63"/></linearGradient>` +
    `<linearGradient id="rayFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8fbff" stop-opacity=".2"/><stop offset="1" stop-color="#e8fbff" stop-opacity="0"/></linearGradient>` +
    `<clipPath id="frame"><rect width="${W}" height="${H}" rx="8"/></clipPath></defs>` +
    `<g clip-path="url(#frame)"><rect width="${W}" height="${H}" fill="url(#water)"/>` +
    `<rect width="${W}" height="2" fill="#7fd6f5" opacity=".35"/>`;

  // Light rays from the surface.
  for (let i = 0; i < 6; i++) {
    const x = 30 + i * 140 + rnd() * 60;
    const w = 18 + rnd() * 20;
    body += `<path class="ray" style="animation-duration:${n(3 + rnd() * 3)}s;animation-delay:-${n(rnd() * 4)}s" d="M${n(x)} 0h${n(w)}l${n(24 + rnd() * 20)} ${SAND}h-${n(w * 2)}z" fill="url(#rayFade)"/>`;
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
