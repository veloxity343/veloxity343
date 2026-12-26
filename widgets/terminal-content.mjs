// The text behind both terminals: the README widget that types itself out,
// and the interactive one at veloxity343.github.io/veloxity343/aboutme.
// Edit freely; both pick up changes on the next workflow run.
//
// `session` is what the README widget types: each step is a command, typed
// character by character, and the lines it prints. A printed line is a list of
// [text, style] pieces; styles are plain, dim, bold, dir, key and ok.
// The interactive page also uses `session` (for whoami, stack.txt and $STATUS),
// plus `about`, `projects`, `curriculum` and `contact` below.

export const prompt = { user: "ryan", host: "melbourne", dir: "~" };

export const session = [
  {
    cmd: "whoami",
    out: [
      [["Ryan Cheong", "bold"], [" · full stack developer · Melbourne, Australia", "plain"]],
      [["web apps, desktop tools and systems software", "dim"]],
    ],
  },
  {
    cmd: "ls projects/",
    out: [
      [
        ["WattsLeft/", "dir"], ["   "], ["Questodian/", "dir"], ["   "], ["Detour/", "dir"], ["   "],
        ["ft_transcendence/", "dir"], ["   "], ["webserv/", "dir"],
      ],
      [["ft_ping/", "dir"], ["   "], ["minishell/", "dir"], ["   "], ["Inception/", "dir"]],
    ],
  },
  {
    cmd: "cat stack.txt",
    out: [
      [["languages   ", "key"], ["TypeScript · Python · Rust · C# · C · C++ · SQL"]],
      [["frameworks  ", "key"], ["React · Node.js · Fastify · FastAPI · .NET · Tauri"]],
      [["data        ", "key"], ["SQLite · MariaDB · Prisma · PostGIS · pandas · NumPy"]],
      [["devops      ", "key"], ["Docker · NGINX · GitHub Actions · Linux"]],
    ],
  },
  {
    cmd: "echo $STATUS",
    out: [[["● ", "ok"], ["open to work", "bold"], [" · software, systems, data and DevOps roles", "plain"]]],
  },
];

// --- Interactive page only ---

// about.txt
export const about = [
  "I build full stack applications in TypeScript, React, Node.js, Python, Rust and C# / .NET, and systems software in C and C++.",
  "I ship with AI coding agents (Claude Code, OpenCode), working from clear specs, project rules and review, not vibes.",
  "Studying software engineering at 42 Kuala Lumpur (project-based, peer-reviewed), after an MSc in Epidemiology at the University of Melbourne, so I like messy data turned into something useful.",
  "Currently building Detour, a geospatial trip planner for Victoria on OpenStreetMap data.",
  "Off the keyboard: scuba diving (Advanced Open Water) and swimming.",
];

// ~/projects/<name>
export const projects = [
  {
    name: "WattsLeft",
    stack: "C#, .NET, Avalonia",
    url: "https://github.com/veloxity343/WattsLeft",
    about: "Windows taskbar app showing battery levels for controllers, mice, keyboards and headsets. Shipped through 11 releases with CI, CodeQL scanning, verified self-updates and winget distribution.",
  },
  {
    name: "ft_transcendence",
    stack: "TypeScript, Node.js, Fastify, Prisma",
    url: "https://github.com/veloxity343/ft_transcendence",
    about: "Real-time multiplayer Pong platform (team of 3; I was project manager and backend lead): REST and WebSocket APIs, Google OAuth, JWT, 2FA, matchmaking, tournaments and chat.",
  },
  {
    name: "Questodian",
    stack: "Rust, axum, SQLite, React, TypeScript, Tauri",
    url: "https://github.com/questodian/Questodian",
    about: "Offline table manager for 5e tabletop games: DM screen, campaign prep, encounters, maps, character sheets and the SRD rules for both editions. Ported from Python to Rust without breaking existing data; desktop app for Windows, macOS and Linux with signed self-updates, an installable web version, and optional sync through the user's own Google Drive. 180+ automated tests in CI.",
  },
  {
    name: "webserv",
    stack: "C++",
    url: "https://github.com/Mecha-Coder/42-webserv",
    about: "Non-blocking HTTP/1.1 server modelled on NGINX (team of 3; I built the socket layer, poll() multiplexing, request parsing and routing).",
  },
  {
    name: "Detour",
    stack: "Python, PostGIS, OpenStreetMap",
    url: "https://github.com/veloxity343/Detour",
    about: "In progress. Route-first trip planner, built with a workflow of role-scoped AI agents.",
  },
  {
    name: "ft_ping",
    stack: "C",
    url: "https://github.com/veloxity343/ft_ping",
    about: "ping rebuilt from scratch with raw ICMP sockets, matched against inetutils behaviour.",
  },
  {
    name: "minishell",
    stack: "C",
    url: "https://github.com/veloxity343/minishell",
    about: "Bash-like shell: parsing, pipes, redirections, built-ins and signals.",
  },
  {
    name: "Inception",
    stack: "Docker Compose",
    url: "https://github.com/veloxity343/inception",
    about: "Multi-container NGINX, WordPress and MariaDB stack with TLS, built from scratch images.",
  },
];

// ~/projects/42-curriculum/<name>
export const curriculum = [
  { name: "cub3D", stack: "C", url: "https://github.com/veloxity343/cub3D", about: "Wolfenstein-style 3D raycasting engine." },
  { name: "philosophers", stack: "C", url: "https://github.com/veloxity343/42_core/tree/main/philosophers", about: "Dining philosophers: multithreading, synchronisation and deadlock prevention." },
  { name: "so_long", stack: "C", url: "https://github.com/veloxity343/42_core/tree/main/so_long", about: "2D maze game with MiniLibX." },
  { name: "push_swap", stack: "C", url: "https://github.com/veloxity343/42_core/tree/main/push_swap", about: "Sorting a stack in the fewest operations." },
  { name: "ft_linear_regression", stack: "Python", url: "https://github.com/veloxity343/ft_linear_regression", about: "Linear regression with gradient descent from scratch." },
];

// contact.txt, and targets for `open`.
export const contact = {
  text: "Hiring for a software engineering, systems, data or DevOps role? I'm based in Melbourne and open to opportunities beyond it. The easiest place to start is a message on LinkedIn, and from there I'm happy to share my resume, email and phone number, or set up a call.",
  links: [
    { name: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/in/ryan-cheong-807b90265/" },
    { name: "github", label: "GitHub", url: "https://github.com/veloxity343" },
  ],
};
