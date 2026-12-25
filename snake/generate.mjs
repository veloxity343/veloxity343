// Generates the contribution snake SVGs.
//
//   node snake/generate.mjs <github-user> <output-dir>
//
// Set GITHUB_TOKEN to use the GitHub API (the workflow does this). Without it,
// the public contribution page is read instead.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchWithToken, fetchWithoutToken } from "./contributions.mjs";
import { planRoute } from "./route.mjs";
import { renderSvg, PALETTES } from "./render.mjs";

const [user, outDir = "dist"] = process.argv.slice(2);
if (!user) {
  console.error("usage: node snake/generate.mjs <github-user> [output-dir]");
  process.exit(1);
}

const token = process.env.GITHUB_TOKEN;
const grid = token ? await fetchWithToken(user, token) : await fetchWithoutToken(user);
const plan = planRoute(grid);

console.log(
  `${grid.length} weeks, ${plan.total} cells eaten in ${plan.path.length} steps, ` +
    `${plan.deaths.length} death(s), longest snake ${Math.max(...plan.lives.map((l) => plan.eats.filter((e) => e.step >= l.start && e.step <= l.end).length)) + plan.initialLength}`,
);

await mkdir(outDir, { recursive: true });
const outputs = {
  "snake.svg": PALETTES.light,
  "snake-dark.svg": PALETTES.dark,
};
for (const [file, palette] of Object.entries(outputs)) {
  const svg = renderSvg(grid, plan, palette);
  await writeFile(join(outDir, file), svg);
  console.log(`wrote ${join(outDir, file)} (${(svg.length / 1024).toFixed(0)} KB)`);
}
