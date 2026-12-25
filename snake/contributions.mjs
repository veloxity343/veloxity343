// Fetches a user's contribution calendar as a grid of levels (0-4).
// grid[x][y]: x = week column, y = weekday row (0 = Sunday).

const LEVELS = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

// Uses the GraphQL API. Any token works, including the one GitHub Actions
// provides automatically.
export async function fetchWithToken(login, token) {
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          weeks { contributionDays { weekday contributionLevel } }
        }
      }
    }
  }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "contribution-snake",
    },
    body: JSON.stringify({ query, variables: { login } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) {
    throw new Error(`GitHub API error: ${JSON.stringify(body.errors ?? body)}`);
  }
  const weeks = body.data.user.contributionsCollection.contributionCalendar.weeks;
  return weeks.map((week) => {
    const column = new Array(7).fill(null); // null = no day (partial first/last week)
    for (const day of week.contributionDays) {
      column[day.weekday] = LEVELS[day.contributionLevel] ?? 0;
    }
    return column;
  });
}

// Reads the public contribution page. Needs no token; handy for local testing,
// but depends on GitHub's page markup, so the workflow uses the API instead.
export async function fetchWithoutToken(login) {
  const res = await fetch(`https://github.com/users/${encodeURIComponent(login)}/contributions`, {
    headers: { "User-Agent": "contribution-snake" },
  });
  if (!res.ok) throw new Error(`Could not load contribution page: HTTP ${res.status}`);
  const html = await res.text();
  const cells = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const id = tag.match(/id="contribution-day-component-(\d+)-(\d+)"/);
    const level = tag.match(/data-level="(\d)"/);
    if (id && level) cells.push({ y: +id[1], x: +id[2], level: +level[1] });
  }
  if (cells.length === 0) throw new Error("No contribution cells found in the page");
  const width = Math.max(...cells.map((c) => c.x)) + 1;
  const grid = Array.from({ length: width }, () => new Array(7).fill(null));
  for (const c of cells) grid[c.x][c.y] = c.level;
  return grid;
}
