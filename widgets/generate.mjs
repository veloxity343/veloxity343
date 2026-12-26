// Builds the README widgets into an output folder.
//
//   node widgets/generate.mjs [output-dir]
//
// GITHUB_TOKEN, if set, raises the API rate limit for the stats card.
// A widget that fails is skipped with a warning, so the copy already on the
// output branch stays in place instead of the whole run failing.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as config from "./config.mjs";
import * as terminalContent from "./terminal-content.mjs";
import { renderTerminal } from "./terminal.mjs";
import { renderDive } from "./dive.mjs";
import { fetchStats } from "./github.mjs";
import { renderStats, THEMES } from "./stats.mjs";

const outDir = process.argv[2] ?? "dist";
await mkdir(outDir, { recursive: true });

const widgets = {
  "terminal.svg": async () => renderTerminal(terminalContent),
  "dive.svg": async () => renderDive(),
};

let stats;
const getStats = async () => (stats ??= await fetchStats(config.user, { token: process.env.GITHUB_TOKEN, ...config.stats }));
widgets["stats.svg"] = async () => renderStats(await getStats(), THEMES.light, config.stats);
widgets["stats-dark.svg"] = async () => renderStats(await getStats(), THEMES.dark, config.stats);

let failed = 0;
for (const [file, build] of Object.entries(widgets)) {
  try {
    const svg = await build();
    await writeFile(join(outDir, file), svg);
    console.log(`wrote ${join(outDir, file)} (${(svg.length / 1024).toFixed(1)} KB)`);
  } catch (err) {
    failed++;
    // Shows up as a warning on the workflow run.
    console.log(`::warning::Skipped ${file}: ${err.message}`);
  }
}
if (failed === Object.keys(widgets).length) process.exit(1);
