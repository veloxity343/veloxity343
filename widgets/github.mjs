// Collects the numbers for the stats card from public GitHub data.
// GITHUB_TOKEN, if set, only raises the API rate limit; nothing private is read.

const API = "https://api.github.com";

async function get(url, token, accept = "application/vnd.github+json") {
  const res = await fetch(url, {
    headers: {
      Accept: accept,
      "User-Agent": "readme-widgets",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status} ${await res.text()}`);
  return accept.includes("json") ? res.json() : res.text();
}

// Daily contribution counts for the last year, from the public contribution
// page (the same data as the graph on the profile).
export async function fetchCalendar(login) {
  const html = await get(`https://github.com/users/${encodeURIComponent(login)}/contributions`, null, "text/html");
  const days = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
    const level = tag.match(/data-level="(\d)"/);
    if (date && level) days.push({ date: date[1], level: +level[1] });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const total = html.match(/([\d,]+)\s+contributions?\s+in the last year/);
  return { days, total: total ? +total[1].replace(/,/g, "") : null };
}

function streaks(days) {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.level > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // The current streak may end yesterday: today isn't over yet.
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i].level === 0) i--;
  while (i >= 0 && days[i].level > 0) {
    current++;
    i--;
  }
  return { current, longest };
}

// extraRepos: "owner/name" repos outside the account to count languages from,
// e.g. an organisation's project.
export async function fetchStats(login, { token, excludeRepos = [], excludeLanguages = [], extraRepos = [] } = {}) {
  const repos = await get(`${API}/users/${encodeURIComponent(login)}/repos?type=owner&per_page=100`, token);
  const own = repos.filter((r) => !r.fork && !excludeRepos.includes(r.name));

  const bytes = new Map();
  const languageUrls = [...own.map((r) => r.languages_url), ...extraRepos.map((full) => `${API}/repos/${full}/languages`)];
  for (const url of languageUrls) {
    const langs = await get(url, token);
    for (const [lang, size] of Object.entries(langs)) {
      if (!excludeLanguages.includes(lang)) bytes.set(lang, (bytes.get(lang) ?? 0) + size);
    }
  }
  const totalBytes = [...bytes.values()].reduce((a, b) => a + b, 0);
  const languages = [...bytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, size]) => ({ name, share: size / totalBytes }));

  const calendar = await fetchCalendar(login);
  return {
    contributions: calendar.total,
    ...streaks(calendar.days),
    repos: own.length,
    stars: own.reduce((a, r) => a + r.stargazers_count, 0),
    languages,
  };
}
