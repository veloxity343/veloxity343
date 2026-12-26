// What the terminal intro types out. Edit freely.
//
// Each step is a command, typed character by character, and the lines it
// prints. A printed line is a list of [text, style] pieces; styles are the
// keys of STYLES in terminal.mjs (plain, dim, bold, dir, accent, ok, key).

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
