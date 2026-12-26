// Stats card: contributions, streaks and repos on the left, and a language
// breakdown on the right. The rows fade in and the language bar fills when the
// page loads. Light and dark versions.

import { esc, n, SANS, svgDoc } from "./svg.mjs";

export const THEMES = {
  light: { bg: "#ffffff", border: "#d0d7de", text: "#1f2328", muted: "#59636e", track: "#eff2f5" },
  dark: { bg: "#0d1117", border: "#30363d", text: "#e6edf3", muted: "#9198a1", track: "#21262d" },
};

// GitHub's language colours (from github/linguist) for common languages.
const LANGUAGE_COLORS = {
  C: "#555555", "C++": "#f34b7d", "C#": "#178600", CSS: "#663399", Go: "#00ADD8", HTML: "#e34c26",
  Java: "#b07219", JavaScript: "#f1e05a", "Jupyter Notebook": "#DA5B0B", Kotlin: "#A97BFF", Lua: "#000080",
  "Objective-C": "#438eff", PHP: "#4F5D95", PLpgSQL: "#336790", PowerShell: "#012456", Python: "#3572A5",
  Ruby: "#701516", Rust: "#dea584", SCSS: "#c6538c", Shell: "#89e051", Svelte: "#ff3e00", Swift: "#F05138",
  TypeScript: "#3178c6", Vue: "#41b883",
};
const OTHER_COLOR = "#8b949e";

// 16x16 line icons.
const ICONS = {
  calendar: `<rect x="2" y="3" width="12" height="11" rx="2"/><path d="M2 7h12M5.5 1.5v3M10.5 1.5v3"/>`,
  flame: `<path d="M8 14.5c-2.8 0-4.5-1.9-4.5-4.3 0-2.2 1.6-3.5 2.4-5.4.3 1.3 1 2 1.8 2.4C7.8 5 8.6 3 10.2 1.5c-.1 2.4 2.3 4 2.3 7.2 0 3.2-2 5.8-4.5 5.8z"/>`,
  trophy: `<path d="M5 2h6v4a3 3 0 0 1-6 0zM5 3.5H2.5V5A2.5 2.5 0 0 0 5 7.5M11 3.5h2.5V5A2.5 2.5 0 0 1 11 7.5M8 9v3M5 14h6M6 12h4"/>`,
  repo: `<path d="M3 2.5A1.5 1.5 0 0 1 4.5 1H13v11H4.5A1.5 1.5 0 0 0 3 13.5zM3 13.5A1.5 1.5 0 0 0 4.5 15H13v-3"/>`,
};

const W = 840;
const H = 196;

export function renderStats(stats, theme, { topLanguages = 6 } = {}) {
  const css = [
    `text{font-family:${SANS};fill:${theme.text}}`,
    `.title{font-size:15px;font-weight:600}`,
    `.label{font-size:13px;fill:${theme.muted}}`,
    `.value{font-size:15px;font-weight:600}`,
    `.small{font-size:12px;fill:${theme.muted}}`,
    `.icon{fill:none;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}`,
    `.in{opacity:0;animation:in .5s ease-out forwards}`,
    `@keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`,
    `.grow{transform:scaleX(0);animation:grow .7s cubic-bezier(.2,.7,.2,1) forwards}`,
    `@keyframes grow{to{transform:scaleX(1)}}`,
  ];

  let body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="${theme.bg}" stroke="${theme.border}"/>`;

  // Left: headline numbers.
  const fmt = (v) => (v === null || v === undefined ? "–" : v.toLocaleString("en-AU"));
  const rows = [
    { icon: "calendar", color: "#2f81f7", label: "Contributions in the last year", value: fmt(stats.contributions) },
    { icon: "flame", color: "#f0883e", label: "Current streak", value: `${fmt(stats.current)} ${stats.current === 1 ? "day" : "days"}` },
    { icon: "trophy", color: "#d29922", label: "Longest streak", value: `${fmt(stats.longest)} ${stats.longest === 1 ? "day" : "days"}` },
    { icon: "repo", color: "#3fb950", label: "Public repositories", value: fmt(stats.repos) },
  ];
  body += `<text class="title in" x="28" y="38">GitHub activity</text>`;
  rows.forEach((r, i) => {
    const y = 72 + i * 30;
    body +=
      `<g class="in" style="animation-delay:${150 + i * 110}ms">` +
      `<g class="icon" stroke="${r.color}" transform="translate(28,${y - 12})">${ICONS[r.icon]}</g>` +
      `<text class="label" x="54" y="${y}">${esc(r.label)}</text>` +
      `<text class="value" x="392" y="${y}" text-anchor="end">${esc(r.value)}</text></g>`;
  });

  // Divider.
  body += `<path d="M420 28V${H - 28}" stroke="${theme.border}"/>`;

  // Right: languages, as one bar plus a legend.
  const top = stats.languages.slice(0, topLanguages);
  const rest = stats.languages.slice(topLanguages).reduce((a, l) => a + l.share, 0);
  const langs = top.map((l) => ({ ...l, color: LANGUAGE_COLORS[l.name] ?? OTHER_COLOR }));
  if (rest > 0.0005) langs.push({ name: "Other", share: rest, color: OTHER_COLOR });

  const barX = 448;
  const barW = W - barX - 28;
  body += `<text class="title in" x="${barX}" y="38">Languages</text>`;
  body += `<defs><clipPath id="bar"><rect x="${barX}" y="56" width="${barW}" height="10" rx="5"/></clipPath></defs>`;
  body += `<rect x="${barX}" y="56" width="${barW}" height="10" rx="5" fill="${theme.track}"/>`;
  let x = barX;
  let delay = 300;
  body += `<g clip-path="url(#bar)">`;
  for (const l of langs) {
    const w = l.share * barW;
    body += `<rect class="grow" style="transform-origin:${n(x)}px 0;animation-delay:${delay}ms" x="${n(x)}" y="56" width="${n(w + 0.5)}" height="10" fill="${l.color}"/>`;
    x += w;
    delay += 120;
  }
  body += `</g>`;

  // Legend in two columns.
  langs.forEach((l, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = barX + col * (barW / 2);
    const ly = 96 + row * 26;
    const pct = l.share * 100;
    body +=
      `<g class="in" style="animation-delay:${400 + i * 80}ms">` +
      `<circle cx="${n(lx + 5)}" cy="${ly - 4}" r="5" fill="${l.color}"/>` +
      `<text x="${n(lx + 18)}" y="${ly}" style="font-size:13px">${esc(l.name)}</text>` +
      `<text class="small" x="${n(lx + barW / 2 - 16)}" y="${ly}" text-anchor="end">${pct < 0.1 ? "<0.1" : pct.toFixed(1)}%</text></g>`;
  });

  return svgDoc(W, H, css.join(""), body, `GitHub stats: ${fmt(stats.contributions)} contributions in the last year, top languages ${top.map((l) => l.name).join(", ")}`);
}
