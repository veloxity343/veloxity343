// Small helpers shared by the widgets.

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Rounds for compact output.
export const n = (v) => +(+v).toFixed(2);

// Deterministic pseudo-random numbers, so a widget comes out the same for the
// same input (and the output branch only changes when the content does).
export function random(seed = 1) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace";
export const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

// Pixel art: rows of characters, each mapped to a colour in `palette`
// ('.' or ' ' = transparent). Runs of one colour become one rect.
export function sprite(rows, palette, px = 1) {
  let out = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (palette[c]) out += `<rect x="${x * px}" y="${y * px}" width="${(end - x) * px}" height="${px}" fill="${palette[c]}"/>`;
      x = end;
    }
  });
  return out;
}

export const svgDoc = (width, height, css, body, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">` +
  `<title>${esc(label)}</title><style>${css}</style>${body}</svg>`;
