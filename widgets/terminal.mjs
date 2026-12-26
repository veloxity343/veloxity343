// Terminal intro: a terminal window that types out a few commands and their
// output, then waits at a blinking cursor. Plays once each time the page loads.
//
// Every character is placed on a fixed grid (CHAR_W wide), so the layout and
// the cursor line up whichever monospace font the viewer's system has.

import { esc, n, random, MONO, svgDoc } from "./svg.mjs";

const WIDTH = 720;
const PAD = 20;
const TITLE_H = 32;
const LINE_H = 21;
const FONT = 14;
const CHAR_W = 8.4;

const STYLES = {
  plain: { fill: "#c9d1d9" },
  dim: { fill: "#8b949e" },
  bold: { fill: "#f0f6fc", weight: 700 },
  dir: { fill: "#58a6ff", weight: 700 },
  key: { fill: "#d2a8ff" },
  ok: { fill: "#3fb950" },
  user: { fill: "#7ee787", weight: 700 },
  path: { fill: "#79c0ff", weight: 700 },
};

export function renderTerminal({ prompt, session }) {
  const rnd = random(7);
  const lines = []; // { pieces: [[text, style]], shownAt, typed?: [{ col, at }] }
  const cursor = []; // [time, line, col]
  const promptPieces = [
    [`${prompt.user}@${prompt.host}`, "user"],
    [":", "plain"],
    [prompt.dir, "path"],
    ["$ ", "plain"],
  ];
  const promptLen = promptPieces.reduce((a, [t]) => a + t.length, 0);

  let t = 600;
  for (const step of session) {
    const line = { pieces: [...promptPieces, [step.cmd, "plain"]], shownAt: t, typed: [] };
    lines.push(line);
    cursor.push([t, lines.length - 1, promptLen]);
    t += 350;
    [...step.cmd].forEach((_, i) => {
      t += 45 + rnd() * 75; // uneven, like real typing
      line.typed.push({ col: promptLen + i, at: t });
      cursor.push([t, lines.length - 1, promptLen + i + 1]);
    });
    t += 420; // hit enter
    for (const out of step.out) {
      lines.push({ pieces: out, shownAt: t });
      t += 70;
    }
    t += 650;
  }
  lines.push({ pieces: promptPieces, shownAt: t });
  cursor.push([t, lines.length - 1, promptLen]);
  const total = t;

  const height = TITLE_H + PAD + lines.length * LINE_H + PAD - 6;
  const baseline = (i) => TITLE_H + PAD + i * LINE_H + FONT - 2;

  const css = [
    `text{font-family:${MONO};font-size:${FONT}px}`,
    `.h{visibility:hidden;animation:show 1ms forwards}`,
    `@keyframes show{to{visibility:visible}}`,
    `.blink{animation:blink 1.1s step-end infinite}`,
    `@keyframes blink{50%{opacity:0}}`,
  ];
  for (const [name, s] of Object.entries(STYLES)) {
    css.push(`.${name}{fill:${s.fill}${s.weight ? `;font-weight:${s.weight}` : ""}}`);
  }

  // Window chrome.
  let body =
    `<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="10" fill="#0d1117" stroke="#30363d"/>` +
    `<path d="M0.5 ${TITLE_H}V10.5a10 10 0 0 1 10-10h${WIDTH - 21}a10 10 0 0 1 10 10V${TITLE_H}z" fill="#161b22"/>` +
    `<path d="M0.5 ${TITLE_H}h${WIDTH - 1}" stroke="#30363d"/>` +
    ["#ff5f57", "#febc2e", "#28c840"].map((c, i) => `<circle cx="${20 + i * 20}" cy="16" r="6" fill="${c}"/>`).join("") +
    `<text x="${WIDTH / 2}" y="21" text-anchor="middle" class="dim" style="font-size:13px">${esc(
      `${prompt.user}@${prompt.host}: ${prompt.dir}`,
    )}</text>`;

  // Text. Spaces aren't drawn: every other character gets its own x position.
  lines.forEach((line, i) => {
    const typedAt = new Map((line.typed ?? []).map((c) => [c.col, c.at]));
    let col = 0;
    let inner = "";
    for (const [text, style = "plain"] of line.pieces) {
      const xs = [];
      let chars = "";
      for (const ch of text) {
        if (ch !== " ") {
          const x = n(PAD + col * CHAR_W);
          const at = typedAt.get(col);
          // Typed characters appear one by one; the rest of the line at once.
          chars += at === undefined ? esc(ch) : `<tspan class="h" style="animation-delay:${Math.round(at)}ms">${esc(ch)}</tspan>`;
          xs.push(x);
        }
        col++;
      }
      if (xs.length) inner += `<text class="${style}" x="${xs.join(" ")}" y="${baseline(i)}">${chars}</text>`;
    }
    body += `<g class="h" style="animation-delay:${Math.round(line.shownAt)}ms">${inner}</g>`;
  });

  // Cursor: jumps along as characters are typed, then blinks at the last prompt.
  const frames = cursor.map(([at, line, col]) => {
    const x = n(PAD + col * CHAR_W);
    const y = n(baseline(line) - FONT + 2);
    return `${n((at / total) * 100)}%{transform:translate(${x}px,${y}px)}`;
  });
  css.push(`@keyframes cursor{${frames.join("")}}`, `.cur{animation:cursor ${Math.round(total)}ms step-end forwards}`);
  const [, l0, c0] = cursor[0];
  body +=
    `<g class="h" style="animation-delay:${cursor[0][0]}ms"><g class="cur" style="transform:translate(${n(PAD + c0 * CHAR_W)}px,${n(baseline(l0) - FONT + 2)}px)">` +
    `<rect class="blink" width="${CHAR_W}" height="${FONT + 2}" fill="#c9d1d9" opacity="0.85"/></g></g>`;

  return svgDoc(WIDTH, height, css.join(""), body, "Terminal introducing Ryan Cheong: whoami, projects and tech stack");
}
