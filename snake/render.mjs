// Turns a planned route into an animated SVG (CSS keyframes, no scripts).
//
// How the animation is built:
// - The head's route is stored once, as one set of keyframes. Segment k uses
//   the same keyframes delayed by k steps, so it is always where the head was
//   k steps ago. That is exactly how a snake's body moves, and the file stays
//   small however long the snake gets.
// - Each segment sits in a wrapper that switches it on once the snake is long
//   enough to have it, and off when the snake dies.
// - A dead snake is drawn as a separate, still copy that blinks, then vanishes.
//   Each death makes the next life faster (the blink and the finale keep the
//   normal pace), so it doesn't drag after a crash. Every life has its own set
//   of segments, delayed by its own step length.
// - The finale: once every cell is eaten, the snake blinks and vanishes, then a
//   snake runs along each row (even rows from the left, odd from the right, a
//   beat apart), putting each cell's colour back as it passes and emptying the
//   progress bar. They leave the grid as it was at the start, so the loop is
//   seamless.

export const PALETTES = {
  light: {
    border: "#1b1f230a",
    snake: "purple",
    empty: "#ebedf0",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
  dark: {
    border: "#1b1f230a",
    snake: "purple",
    empty: "#161b22",
    levels: ["#161b22", "#01311f", "#034525", "#0f6d31", "#00c647"],
  },
};

const PITCH = 16; // distance between cell origins
const CELL = 12; // cell size

const segmentSize = (k) => 6.5 + 7.9 * 0.8 ** k; // head 14.4, shrinking toward the tail
const n = (v) => +v.toFixed(2);

export function renderSvg(
  grid,
  plan,
  palette,
  {
    stepMs = 100,
    speedUp = 1.25, // each death makes the next life this much faster...
    maxSpeed = 3, // ...up to this many times the first life's speed
    winBlink = 8,
    lapLength = 5,
    lapSpeed = 2,
    rowStagger = 1.5,
    endHold = 6,
  } = {},
) {
  const { path, eats, lives, deaths, initialLength } = plan;
  const W = grid.length;
  const lastStep = path.length - 1;

  // --- Time: how long each step of the route takes. ---
  // Moves in life L take stepMs / speed(L); everything else (the pause while a
  // dead snake blinks, and the finale) takes stepMs.
  const lifeStepMs = lives.map((_, L) => stepMs / Math.min(maxSpeed, speedUp ** L));
  const stepLength = new Array(path.length).fill(stepMs);
  lives.forEach((life, L) => {
    for (let i = life.start + 1; i <= life.end; i++) stepLength[i] = lifeStepMs[L];
  });
  const startOf = [0];
  for (let i = 1; i < path.length; i++) startOf[i] = startOf[i - 1] + stepLength[i];
  // Milliseconds from the start of the loop to step s (fractional steps allowed;
  // past the route, steps are stepMs long).
  const time = (s) => {
    if (s >= lastStep) return startOf[lastStep] + (s - lastStep) * stepMs;
    if (s <= 0) return 0;
    const i = Math.floor(s);
    return startOf[i] + (s - i) * stepLength[i + 1];
  };

  // --- Finale timing (in steps; lap snakes move lapSpeed cells per step). ---
  const lapStart = lastStep + 1 + winBlink + 2;
  const perCell = 1 / lapSpeed;
  const rowStart = (y) => lapStart + y * rowStagger; // when row y's head reaches the first cell
  const fromLeft = (y) => y % 2 === 0;
  // When the lap snake's head reaches cell (x, y), which is when it's coloured again.
  const refillAt = (x, y) => rowStart(y) + (fromLeft(y) ? x : W - 1 - x) * perCell;
  const lapEnd = rowStart(6) + (W - 1 + lapLength) * perCell + 1;
  const duration = Math.ceil(time(lapEnd + endHold));
  const pct = (step) => `${n((Math.max(0, Math.min(time(step), duration)) / duration) * 100)}%`;

  const css = [];
  const body = [];

  css.push(
    `:root{--cb:${palette.border};--cs:${palette.snake};--ce:${palette.empty};` +
      palette.levels.map((c, i) => `--c${i}:${c}`).join(";") +
      "}",
    `.c{shape-rendering:geometricPrecision;fill:var(--ce);stroke-width:1px;stroke:var(--cb);width:${CELL}px;height:${CELL}px;animation:none ${duration}ms step-end infinite}`,
    `.s{shape-rendering:geometricPrecision;fill:var(--cs);animation:head ${duration}ms linear infinite}`,
    `.v,.d{opacity:0;animation:none ${duration}ms step-end infinite}`,
    `.d{fill:var(--cs);shape-rendering:geometricPrecision}`,
    `.u{transform-origin:0 0;transform:scale(0,1);animation:none ${duration}ms step-end infinite}`,
  );

  // --- Grid cells: coloured until eaten, then empty. ---
  const eatenAt = new Map(eats.map((e) => [`${e.x},${e.y}`, e.step]));
  let cellId = 0;
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < 7; y++) {
      const level = grid[x][y];
      if (level === null) continue;
      const attrs = `x="${x * PITCH + 2}" y="${y * PITCH + 2}" rx="2" ry="2"`;
      const step = eatenAt.get(`${x},${y}`);
      if (!level || step === undefined) {
        body.push(`<rect class="c" ${attrs}/>`);
        continue;
      }
      const id = `c${(cellId++).toString(36)}`;
      css.push(
        `@keyframes ${id}{0%{fill:var(--c${level})}${pct(step)}{fill:var(--ce)}${pct(refillAt(x, y))},100%{fill:var(--c${level})}}`,
        `.${id}{fill:var(--c${level});animation-name:${id}}`,
      );
      body.push(`<rect class="c ${id}" ${attrs}/>`);
    }
  }

  // --- Progress bar: one strip per level, filling up as its cells are eaten. ---
  const barY = 7 * PITCH + 32;
  const barWidth = W * PITCH;
  const counts = [0, 0, 0, 0, 0];
  for (const e of eats) counts[e.level]++;
  // The finale empties the bar as one piece, from its right end: after the i-th
  // cell is coloured again, (total - i) / total of it is left.
  const refills = eats.map((e) => refillAt(e.x, e.y)).sort((a, b) => a - b);
  let offset = 0;
  for (let level = 1; level <= 4; level++) {
    if (!counts[level]) continue;
    const width = (counts[level] / eats.length) * barWidth;
    const frames = ["0%{transform:scale(0,1)}"];
    let eaten = 0;
    for (const e of eats) {
      if (e.level !== level) continue;
      eaten++;
      frames.push(`${pct(e.step)}{transform:scale(${n(eaten / counts[level])},1)}`);
    }
    // This strip's share of the bar, and how much of it is left as the bar empties.
    const from = offset / barWidth;
    const to = (offset + width) / barWidth;
    let shown = 1;
    refills.forEach((t, i) => {
      const left = 1 - (i + 1) / eats.length;
      const scale = n(Math.min(1, Math.max(0, (left - from) / (to - from))));
      if (scale !== shown) frames.push(`${pct(t)}{transform:scale(${(shown = scale)},1)}`);
    });
    frames.push("100%{transform:scale(0,1)}");
    const id = `u${level}`;
    css.push(
      `@keyframes ${id}{${frames.join("")}}`,
      `.${id}{fill:var(--c${level});animation-name:${id};transform-origin:${n(offset)}px 0}`,
    );
    body.push(`<rect class="u ${id}" x="${n(offset)}" y="${barY}" width="${n(width)}" height="${CELL}"/>`);
    offset += width;
  }

  // --- Head route: keyframes only where the movement changes. ---
  const headFrames = [];
  const at = (i) => `translate(${path[i].x * PITCH}px,${path[i].y * PITCH}px)`;
  for (let i = 0; i <= lastStep; i++) {
    const prev = path[i - 1];
    const cur = path[i];
    const next = path[i + 1];
    const straight =
      prev && next && cur.x - prev.x === next.x - cur.x && cur.y - prev.y === next.y - cur.y;
    if (!straight) headFrames.push(`${pct(i)}{transform:${at(i)}}`);
  }
  headFrames.push(`100%{transform:${at(lastStep)}}`);
  css.push(`@keyframes head{${headFrames.join("")}}`);

  // --- The segments of each life. ---
  // In each life the snake starts at initialLength and grows by one per eat.
  // Segment k follows the head k of that life's steps behind. It first shows k
  // steps into the life (coming out of the corner), or once the snake has grown
  // long enough, and disappears when the life ends.
  const segments = [];
  lives.forEach((life, L) => {
    const lifeEats = eats.filter((e) => e.step >= life.start && e.step <= life.end);
    const maxLength = initialLength + lifeEats.length;
    for (let k = 0; k < maxLength; k++) {
      const from = k < initialLength ? life.start + k : lifeEats[k - initialLength].step;
      const id = `v${L}_${k}`;
      css.push(
        `@keyframes ${id}{0%{opacity:0}${pct(from)}{opacity:1}${pct(life.end + 1)}{opacity:0}100%{opacity:0}}`,
        `.${id}{animation-name:${id}}`,
      );
      const size = segmentSize(k);
      const o = n((PITCH - size) / 2);
      segments.push({
        k,
        svg: `<g class="v ${id}"><rect class="s" style="animation-delay:${n(k * lifeStepMs[L])}ms" x="${o}" y="${o}" width="${n(size)}" height="${n(size)}" rx="${n(size / 3.2)}"/></g>`,
      });
    }
  });

  // --- Still copies of the snake: blinking where it died, and resting at the end. ---
  const still = (id, cells, frames) => {
    css.push(`@keyframes ${id}{${frames.join("")}}`, `.${id}{animation-name:${id}}`);
    const rects = cells.map((p, k) => {
      const size = segmentSize(k);
      const o = (PITCH - size) / 2;
      return `<rect x="${n(p.x * PITCH + o)}" y="${n(p.y * PITCH + o)}" width="${n(size)}" height="${n(size)}" rx="${n(size / 3.2)}"/>`;
    });
    // Head last, so it is drawn on top of the body it crashed into.
    body.push(`<g class="d ${id}">${rects.reverse().join("")}</g>`);
  };
  deaths.forEach((death, i) => {
    const frames = ["0%{opacity:0}"];
    const respawn = lives[i + 1].start;
    for (let s = death.step; s < respawn; s += 2) frames.push(`${pct(s)}{opacity:1}`, `${pct(s + 1)}{opacity:0.25}`);
    frames.push(`${pct(respawn)}{opacity:0}`, "100%{opacity:0}");
    still(`d${i}`, death.body, frames);
  });
  // Every cell eaten: the snake blinks as if it died, then vanishes.
  const win = ["0%{opacity:0}"];
  for (let s = lastStep + 1; s < lastStep + 1 + winBlink; s += 2) win.push(`${pct(s)}{opacity:1}`, `${pct(s + 1)}{opacity:0.25}`);
  win.push(`${pct(lastStep + 1 + winBlink)}{opacity:0}`, "100%{opacity:0}");
  still("dz", plan.finalBody, win);

  // --- The lap of honour: one snake per row, out of one edge and into the other. ---
  const lap = [];
  for (let y = 0; y < 7; y++) {
    const id = `r${y}`;
    // Head from just outside the grid to where its tail has left it.
    const x0 = fromLeft(y) ? -1 : W;
    const x1 = fromLeft(y) ? W - 1 + lapLength : -lapLength;
    const t0 = rowStart(y) - perCell;
    const t1 = rowStart(y) + (W - 1 + lapLength) * perCell;
    const at = (x) => `transform:translate(${x * PITCH}px,${y * PITCH}px)`;
    css.push(
      `@keyframes ${id}{0%,${pct(t0)}{${at(x0)}}${pct(t1)},100%{${at(x1)}}}`,
      `@keyframes v${id}{0%{opacity:0}${pct(t0)}{opacity:1}${pct(t1 + 1)}{opacity:0}100%{opacity:0}}`,
      `.v${id}{animation-name:v${id}}`,
      `.${id}{animation:${id} ${duration}ms linear infinite}`,
    );
    const segs = [];
    for (let k = lapLength - 1; k >= 0; k--) {
      const size = segmentSize(k);
      const o = n((PITCH - size) / 2);
      segs.push(
        `<rect class="s ${id}" style="animation-delay:${n(k * perCell * stepMs)}ms" x="${o}" y="${o}" width="${n(size)}" height="${n(size)}" rx="${n(size / 3.2)}"/>`,
      );
    }
    lap.push(`<g class="v v${id}">${segs.join("")}</g>`);
  }
  const width = W * PITCH + 2 * PITCH;
  return (
    `<svg viewBox="-16 -32 ${width} 192" width="${width}" height="192" xmlns="http://www.w3.org/2000/svg">` +
    `<style>${css.join("")}</style>` +
    body.join("") +
    segments
      .sort((a, b) => b.k - a.k)
      .map((seg) => seg.svg)
      .join("") + // heads drawn last, on top
    `<clipPath id="grid"><rect x="0" y="0" width="${W * PITCH}" height="${7 * PITCH}"/></clipPath>` +
    `<g clip-path="url(#grid)">${lap.join("")}</g>` +
    `</svg>`
  );
}
