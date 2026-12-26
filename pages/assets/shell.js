// A tiny pretend shell about Ryan, for the portfolio (embedded) and /aboutme/ (full screen).
// Everything it knows comes from content.js, which the deploy workflow copies from
// widgets/terminal-content.mjs (the same file the README terminal widget types out).
//
// The file system is made up:
//   ~/about.txt  ~/stack.txt  ~/contact.txt
//   ~/projects/<project>/README.md
//   ~/projects/42-curriculum/<project>/README.md
//   ~/.dive  ~/.snake   (hidden: `ls -a` shows them)

import * as content from "./content.js";

const { prompt: who, session, about, projects, curriculum, contact } = content;
const HOME = ["home", who.user];
const linkTo = (name) => contact.links.find((l) => l.name === name);
/** Ryan's GitHub profile, from content.js: where the red button goes. */
export const profileUrl = linkTo("github").url;

const HINT = "try: help · ls projects · contact";

const MARKUP = `
  <div class="term-bar">
    <span class="lights"></span>
    <p class="term-title"></p>
    <span class="term-extra"></span>
  </div>
  <div class="term-glass">
    <div class="term-screen">
      <div class="term-out" role="log" aria-live="polite" aria-label="Terminal output"></div>
      <form class="term-line" autocomplete="off">
        <label class="term-prompt"></label>
        <input class="term-input" type="text" spellcheck="false" autocapitalize="off" autocorrect="off"
          autocomplete="off" enterkeyhint="go" aria-label="Type a command">
      </form>
    </div>
  </div>
  <nav class="term-chips" aria-label="Quick commands"></nav>`;

/**
 * Builds a terminal inside `root` (an element with class "term").
 *  - autofocus: put the cursor in it straight away (the full-screen page).
 *  - pageTitle: keep the tab's title in step with the current directory.
 *  - startWhenSeen: type the intro only once it's scrolled into view (the portfolio).
 *  - extra: an element for the title bar's right-hand side (an "open full screen" link).
 *  - links: { portfolio } for `exit` and `portfolio`.
 *  - missing: the address of a page that doesn't exist (the not-found page): it opens with a
 *    failed `cd` there instead of typing `whoami`.
 *  - lights: what the title bar's red, yellow and green buttons do. Each is left out (the button
 *    does nothing) or { href, label } (go there, with an animation).
 */
export function mountShell(root, { autofocus = false, pageTitle = false, startWhenSeen = false, extra = null, links = {}, lights = {}, missing = null } = {}) {
  root.innerHTML = MARKUP;
  const q = (sel) => root.querySelector(sel);
  const screen = q(".term-screen");
  const output = q(".term-out");
  const form = q(".term-line");
  const input = q(".term-input");
  const promptEl = q(".term-prompt");
  const titleEl = q(".term-title");
  const chips = q(".term-chips");
  const id = "term-" + Math.random().toString(36).slice(2, 8);
  input.id = id;
  promptEl.htmlFor = id;
  input.placeholder = HINT;
  if (extra) q(".term-extra").append(extra);
  q(".lights").append(...windowButtons(root, lights));

  // ---------- Output ----------
  // A line is a list of pieces. A piece is a string, or
  //   { text, cls }            styled text
  //   { text, cls, run: cmd }  click to run a command
  //   { text, cls, href: url } a link (in a new tab, or this one with here: true)
  function render(piece) {
    if (typeof piece === "string") return document.createTextNode(piece);
    let el;
    if (piece.href) {
      el = document.createElement("a");
      el.href = piece.href;
      if (!piece.here) {
        el.target = "_blank";
        el.rel = "noopener";
      }
      el.className = `link ${piece.cls ?? ""}`;
    } else if (piece.run) {
      el = document.createElement("button");
      el.type = "button";
      el.className = `run ${piece.cls ?? ""}`;
      el.title = `Run: ${piece.run}`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        execute(piece.run);
      });
    } else {
      el = document.createElement("span");
      if (piece.cls) el.className = piece.cls;
    }
    el.textContent = piece.text;
    return el;
  }

  function print(...pieces) {
    const div = document.createElement("div");
    for (const p of pieces) div.append(render(p));
    output.append(div);
  }
  const blank = () => print("");
  // Puts an element (a picture, a game board) on its own line.
  function printElement(el) {
    const div = document.createElement("div");
    div.className = "term-media";
    div.append(el);
    output.append(div);
    return div;
  }
  const err = (text, ...rest) => print({ text, cls: "err" }, ...rest);

  // Lines from terminal-content.mjs's session ([text, style] pairs).
  function printSession(lines) {
    for (const line of lines) print(...line.map(([text, cls]) => ({ text, cls })));
  }
  const fromSession = (match) => session.find((s) => s.cmd.includes(match))?.out ?? [];

  function scrollDown() {
    screen.scrollTop = screen.scrollHeight;
  }

  // ---------- File system ----------
  const file = (show) => ({ type: "file", show });
  const dir = (children) => ({ type: "dir", children });

  function projectDir(p) {
    return {
      ...dir({ "README.md": file(() => showProject(p)) }),
      project: p,
    };
  }

  const fsRoot = dir({
    home: dir({
      [who.user]: dir({
        "about.txt": file(showAbout),
        "stack.txt": file(() => printSession(fromSession("stack"))),
        "contact.txt": file(showContact),
        ".dive": file(dive),
        ".snake": file(() => print("It's a game. Run it: ", { text: "snake", run: "snake" })),
        projects: dir({
          ...Object.fromEntries(projects.map((p) => [p.name, projectDir(p)])),
          "42-curriculum": dir(Object.fromEntries(curriculum.map((p) => [p.name, projectDir(p)]))),
        }),
      }),
    }),
  });

  let cwd = [...HOME];

  // Turns a path into a list of names from the root (whether or not it exists).
  function resolve(path = "") {
    let parts;
    if (path === "" || path === "~") parts = [...HOME];
    else if (path.startsWith("~/")) parts = [...HOME, ...path.slice(2).split("/")];
    else if (path.startsWith("/")) parts = path.split("/");
    else parts = [...cwd, ...path.split("/")];
    const out = [];
    for (const part of parts) {
      if (part === "" || part === ".") continue;
      if (part === "..") out.pop();
      else out.push(part);
    }
    return out;
  }

  function nodeAt(parts) {
    let node = fsRoot;
    for (const name of parts) {
      if (node.type !== "dir") return null;
      // Case-insensitive, so `cd Projects` or `cat webSERV` still work.
      const key = Object.keys(node.children).find((k) => k.toLowerCase() === name.toLowerCase());
      if (!key) return null;
      node = node.children[key];
    }
    return node;
  }

  // The real spelling of a path, for display.
  function canonical(parts) {
    let node = fsRoot;
    return parts.map((name) => {
      const key = Object.keys(node.children).find((k) => k.toLowerCase() === name.toLowerCase());
      node = node.children[key];
      return key;
    });
  }

  function display(parts) {
    const home = HOME.join("/");
    const full = parts.join("/");
    if (full === home) return "~";
    if (full.startsWith(home + "/")) return "~/" + full.slice(home.length + 1);
    return "/" + full;
  }

  // A path to use in clickable commands, relative to the current directory.
  function relative(parts) {
    const here = cwd.join("/");
    const full = parts.join("/");
    if (full.startsWith(here + "/")) return full.slice(here.length + 1);
    return display(parts);
  }

  // ---------- What files show ----------
  function showAbout() {
    for (const point of about) print({ text: "• ", cls: "dim" }, point);
  }

  function showContact() {
    print(contact.text);
    blank();
    for (const l of contact.links) {
      print({ text: l.label.padEnd(10), cls: "key" }, { text: l.url.replace(/^https:\/\/(www\.)?/, ""), href: l.url });
    }
    blank();
    print({ text: "tip: ", cls: "dim" }, { text: "open linkedin", run: "open linkedin" });
  }

  function showProject(p) {
    print({ text: p.name, cls: "bold" });
    print({ text: "stack   ", cls: "key" }, p.stack);
    print({ text: "repo    ", cls: "key" }, { text: p.url.replace(/^https:\/\//, ""), href: p.url });
    blank();
    print(p.about);
  }

  // ---------- Commands ----------
  const COMMANDS = {
    help: { about: "show this list", run: help },
    whoami: { about: "who I am", run: () => printSession(fromSession("whoami")) },
    about: { about: "a bit more about me", run: showAbout },
    ls: { about: "list a directory", args: "[dir]", run: ls },
    cd: { about: "change directory", args: "[dir]", run: cd },
    cat: { about: "print a file or project", args: "<file>", run: cat },
    open: { about: "open a project, linkedin or github in a new tab", args: "<name>", run: open },
    tree: { about: "show everything at once", run: tree },
    stack: { about: "the tech I use", run: () => printSession(fromSession("stack")) },
    contact: { about: "how to reach me", run: showContact },
    pwd: { about: "where you are", run: () => print(display(cwd)) },
    echo: { about: "print text ($STATUS is worth a try)", args: "<text>", run: echo },
    history: { about: "commands you've run", run: () => history.forEach((h, i) => print({ text: String(i + 1).padStart(4) + "  ", cls: "dim" }, h)) },
    clear: { about: "clear the screen (or Ctrl+L)", run: () => output.replaceChildren() },
    date: { about: "the time in Melbourne", run: date },
    portfolio: { about: "the same, as a regular web page", run: portfolio },
    exit: { about: "leave", run: exit },
  };

  // Not listed in help.
  const HIDDEN = {
    sudo: () => err(`${who.user} is not in the sudoers file. This incident will be reported.`),
    rm: () => err("rm: let's not."),
    make: () => print("make: Nothing to be done for 'all'."),
    ping: ping,
    vim: () => print("You're already in the best editor: this one. (Type ", { text: "help", run: "help" }, " for commands.)"),
    hello: () => print("Hi! 👋 Try ", { text: "whoami", run: "whoami" }, "."),
    dive,
    snake: playSnake,
  };
  HIDDEN.nano = HIDDEN.emacs = HIDDEN.vim;
  HIDDEN.hi = HIDDEN.hello;
  HIDDEN.ll = HIDDEN.dir = ls;

  function help() {
    print("Commands you can run (click one to try it):");
    blank();
    const width = Math.max(...Object.entries(COMMANDS).map(([n, c]) => (n + (c.args ? " " + c.args : "")).length)) + 3;
    for (const [name, c] of Object.entries(COMMANDS)) {
      const usage = name + (c.args ? " " + c.args : "");
      print("  ", { text: name, cls: "ok", run: name }, { text: usage.slice(name.length).padEnd(width - name.length), cls: "dim" }, c.about);
    }
    blank();
    print({ text: "Tab completes names, ↑ and ↓ go through history. A few things are hidden: ", cls: "dim" }, { text: "ls -a", run: "ls -a" });
  }

  function entry(parts, name, node) {
    const path = relative([...parts, name]);
    return node.type === "dir"
      ? { text: name + "/", cls: "dir", run: node.project ? `cat ${path}` : `cd ${path} && ls` }
      : { text: name, run: `cat ${path}` };
  }

  const hidden = (name) => name.startsWith(".");

  function ls(args = []) {
    const all = args.some((a) => /^-\w*a/.test(a));
    const path = args.find((a) => !a.startsWith("-")) ?? ".";
    const parts = resolve(path);
    const node = nodeAt(parts);
    if (!node) return err(`ls: ${path}: No such file or directory`);
    if (node.type === "file") return print(path);
    const real = canonical(parts);
    const pieces = [];
    for (const [name, child] of Object.entries(node.children)) {
      if (hidden(name) && !all) continue;
      if (pieces.length) pieces.push("   ");
      pieces.push(entry(real, name, child));
    }
    print(...pieces);
  }

  function cd([path] = []) {
    const parts = resolve(path);
    const node = nodeAt(parts);
    if (!node) return err(`cd: ${path}: No such file or directory`);
    if (node.type !== "dir") return err(`cd: ${path}: Not a directory`);
    cwd = canonical(parts);
    updatePrompt();
  }

  function cat(args = []) {
    if (!args.length) return err("cat: which file? Try ", { text: "ls", run: "ls" });
    for (const path of args) {
      const node = nodeAt(resolve(path));
      if (!node) err(`cat: ${path}: No such file or directory`);
      // A project folder prints its README, to save a step.
      else if (node.project) showProject(node.project);
      else if (node.type === "dir") err(`cat: ${path}: Is a directory`);
      else node.show();
    }
  }

  function findTarget(name) {
    const lower = name.toLowerCase();
    const link = linkTo(lower);
    if (link) return { label: link.label, url: link.url };
    const p = [...projects, ...curriculum].find((x) => x.name.toLowerCase() === lower);
    if (p) return { label: p.name, url: p.url };
    const node = nodeAt(resolve(name));
    if (node?.project) return { label: node.project.name, url: node.project.url };
    return null;
  }

  function open([name] = []) {
    if (!name) return err("open: open what? e.g. ", { text: "open linkedin", run: "open linkedin" });
    const target = findTarget(name);
    if (!target) return err(`open: ${name}: nothing by that name. Try `, { text: "ls ~/projects", run: "ls ~/projects" });
    print({ text: "Opening ", cls: "dim" }, { text: target.label, href: target.url }, { text: " in a new tab…", cls: "dim" });
    window.open(target.url, "_blank", "noopener");
  }

  function tree() {
    const walk = (node, parts, indent) => {
      const names = Object.keys(node.children).filter((name) => !hidden(name));
      names.forEach((name, i) => {
        const child = node.children[name];
        const last = i === names.length - 1;
        print({ text: indent + (last ? "└── " : "├── "), cls: "dim" }, entry(parts, name, child));
        if (child.type === "dir" && !child.project) walk(child, [...parts, name], indent + (last ? "    " : "│   "));
      });
    };
    print({ text: display(cwd), cls: "dir" });
    walk(nodeAt(cwd), cwd, "");
  }

  function echo(args) {
    const text = args.join(" ");
    if (/^\$STATUS$/i.test(text)) return printSession(fromSession("$STATUS"));
    print(
      text
        .replace(/\$USER\b/g, who.user)
        .replace(/\$HOME\b/g, "/" + HOME.join("/"))
        .replace(/\$PWD\b/g, display(cwd))
        .replace(/\$SHELL\b/g, "/bin/aboutme"),
    );
  }

  function date() {
    const now = new Date().toLocaleString("en-AU", {
      timeZone: "Australia/Melbourne",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
    print(`${now} in Melbourne`);
  }

  function exit() {
    print("logout. (Not really: there's nowhere to go.)");
    const back = links.portfolio
      ? [{ text: "the portfolio", run: "portfolio" }, ", "]
      : [];
    const github = profileUrl;
    print("Head back to ", ...back, { text: github.replace(/^https:\/\//, ""), href: github }, ", or say hi on ", { text: "LinkedIn", href: linkTo("linkedin").url }, ".");
  }

  function portfolio() {
    if (!links.portfolio) return print("You're already on it: scroll down for my work, or keep exploring here.");
    print({ text: "Opening the portfolio…", cls: "dim" });
    location.href = links.portfolio;
  }

  async function ping([host = "localhost"] = []) {
    print(`PING ${host}: 56 data bytes`);
    for (let i = 0; i < 4; i++) {
      await sleep(450);
      print(`64 bytes from ${host}: icmp_seq=${i} ttl=64 time=${(0.3 + Math.random() * 0.4).toFixed(3)} ms`);
      scrollDown();
    }
    print({ text: "(I rebuilt ping from scratch once: ", cls: "dim" }, { text: "cat ft_ping", run: "cat ~/projects/ft_ping" }, { text: ")", cls: "dim" });
  }

  // ---------- Hidden extras ----------
  // The dive strip from the README, deploy-generated next to this file.
  function dive() {
    const img = document.createElement("img");
    img.src = new URL("dive.svg", import.meta.url).href;
    img.alt = "Pixel-art fish swimming over a seabed";
    img.className = "term-dive";
    img.addEventListener("load", scrollDown, { once: true });
    printElement(img);
    print({ text: "(The same fish swim at the bottom of my GitHub profile.)", cls: "dim" });
  }

  // Snake, on a board of contribution-graph cells. Arrow keys or WASD (or swipes) steer, q quits.
  // The game owns the keyboard while it runs; `game` is how the input hands keys over.
  let game = null;
  const SNAKE_LEVELS = ["#01311f", "#034525", "#0f6d31", "#00c647"];

  function playSnake() {
    const PITCH = 14;
    const CELL = 11;
    const cols = Math.max(12, Math.min(40, Math.floor((output.clientWidth - 4) / PITCH)));
    const rows = 10;
    const canvas = document.createElement("canvas");
    const ratio = window.devicePixelRatio || 1;
    canvas.width = cols * PITCH * ratio;
    canvas.height = rows * PITCH * ratio;
    canvas.style.width = `${cols * PITCH}px`;
    canvas.style.height = `${rows * PITCH}px`;
    canvas.className = "term-snake";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Snake game board");
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);

    let best = 0;
    try { best = Number(localStorage.getItem("snake-best")) || 0; } catch {}
    const status = document.createElement("div");
    output.append(status);
    printElement(canvas);
    const showStatus = (note) => {
      status.replaceChildren(
        render({ text: "snake", cls: "bold" }),
        render({ text: `  score ${score}  best ${best}  `, cls: "key" }),
        render({ text: note, cls: "dim" }),
      );
    };

    const at = (x, y) => y * cols + x;
    let body = [at(2, 5), at(1, 5), at(0, 5)];
    let dir = [1, 0];
    const turns = [];
    let food = null;
    let score = 0;
    let started = false;
    let dead = false;
    let flash = true;

    function placeFood() {
      const taken = new Set(body);
      const free = [];
      for (let i = 0; i < cols * rows; i++) if (!taken.has(i)) free.push(i);
      food = { cell: free[Math.floor(Math.random() * free.length)], level: 1 + Math.floor(Math.random() * 4) };
    }

    function draw() {
      ctx.clearRect(0, 0, cols * PITCH, rows * PITCH);
      const cell = (i, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect((i % cols) * PITCH + 1, Math.floor(i / cols) * PITCH + 1, CELL, CELL, 2);
        ctx.fill();
      };
      for (let i = 0; i < cols * rows; i++) cell(i, "#22201d");
      if (food) cell(food.cell, SNAKE_LEVELS[food.level - 1]);
      if (flash) body.forEach((i, k) => cell(i, k === 0 ? "#c37bd4" : "#9c4fb0"));
    }

    // Queued turns, so two quick key presses between steps both count (but never a U-turn).
    function steer(dx, dy) {
      const last = turns.at(-1) ?? dir;
      if ((dx === -last[0] && dy === -last[1]) || (dx === last[0] && dy === last[1])) return;
      if (turns.length < 2) turns.push([dx, dy]);
      if (!started) {
        started = true;
        showStatus("q to quit");
      }
    }

    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
    let finished;
    const over = new Promise((r) => (finished = r));
    game = {
      key(e) {
        const key = e.key.toLowerCase();
        if (e.key === "Escape" || key === "q" || (e.ctrlKey && key === "c")) end("quit");
        else if (e.ctrlKey || e.metaKey || e.altKey) return; // shortcuts still work
        else if (KEYS[e.key] ?? KEYS[key]) steer(...(KEYS[e.key] ?? KEYS[key]));
        e.preventDefault(); // nothing gets typed while playing
      },
    };

    // Swipes on the board steer too.
    let touch = null;
    canvas.addEventListener("pointerdown", (e) => (touch = [e.clientX, e.clientY]));
    canvas.addEventListener("pointerup", (e) => {
      if (!touch) return;
      const dx = e.clientX - touch[0];
      const dy = e.clientY - touch[1];
      touch = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
      if (Math.abs(dx) > Math.abs(dy)) steer(Math.sign(dx), 0);
      else steer(0, Math.sign(dy));
    });
    canvas.style.touchAction = "none";

    function step() {
      if (turns.length) dir = turns.shift();
      const head = body[0];
      const x = (head % cols) + dir[0];
      const y = Math.floor(head / cols) + dir[1];
      const next = at(x, y);
      const eating = food && next === food.cell;
      // The tail moves out of the way this step unless the snake grows.
      const blocking = eating ? body : body.slice(0, -1);
      if (x < 0 || x >= cols || y < 0 || y >= rows || blocking.includes(next)) return end("crash");
      body.unshift(next);
      if (eating) {
        score += food.level;
        placeFood();
        showStatus("q to quit");
      } else body.pop();
    }

    let last = 0;
    let frame;
    function loop(now) {
      const interval = Math.max(70, 140 - score * 2);
      if (started && now - last >= interval) {
        last = now;
        step();
        if (dead) return;
      }
      draw();
      frame = requestAnimationFrame(loop);
    }

    async function end(how) {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(frame);
      game = null;
      if (how === "crash" && !reducedMotion) {
        // Blinks, like the snake on my profile when it dies.
        for (let i = 0; i < 6; i++) {
          flash = !flash;
          draw();
          await sleep(150);
        }
      }
      flash = true;
      draw();
      const record = score > best;
      if (record) {
        best = score;
        try { localStorage.setItem("snake-best", String(best)); } catch {}
      }
      showStatus(how === "quit" ? "quit" : "game over");
      print(
        record && score > 0 ? { text: `New best: ${score}! `, cls: "ok" } : { text: `Score ${score}. `, cls: "dim" },
        { text: "play again", run: "snake" },
      );
      scrollDown();
      finished();
    }

    placeFood();
    showStatus("arrow keys or WASD to start (or swipe the board)");
    draw();
    scrollDown();
    input.focus({ preventScroll: true });
    frame = requestAnimationFrame(loop);
    return over;
  }

  // ---------- Running commands ----------
  const history = [];
  let historyAt = 0;
  let busy = false;

  function promptPieces() {
    return [
      { text: `${who.user}@${who.host}`, cls: "user" },
      ":",
      { text: display(cwd), cls: "path" },
      "$ ",
    ];
  }

  function updatePrompt() {
    promptEl.replaceChildren(...promptPieces().map(render));
    titleEl.textContent = `${who.user}@${who.host}: ${display(cwd)}`;
    if (pageTitle) document.title = `${display(cwd)} · Ryan Cheong`;
  }

  // Splits `a && b; c` into commands, and each into words (quotes allowed).
  function parse(line) {
    return line
      .split(/&&|;/)
      .map((part) => [...part.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]))
      .filter((words) => words.length);
  }

  async function execute(line) {
    if (busy) return;
    busy = true;
    print(...promptPieces(), line);
    const trimmed = line.trim();
    if (trimmed) {
      if (history.at(-1) !== trimmed) history.push(trimmed);
      historyAt = history.length;
      for (const [name, ...args] of parse(trimmed)) {
        const cmd = name.toLowerCase();
        const known = COMMANDS[cmd]?.run ?? HIDDEN[cmd];
        if (known) await known(args);
        else err(`command not found: ${name}. Type `, { text: "help", run: "help" }, " to see what's here.");
      }
    }
    busy = false;
    scrollDown();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    input.placeholder = "";
    const line = input.value;
    input.value = "";
    execute(line);
  });

  // ---------- Keys: history, completion, shortcuts ----------
  let lastTab = 0;

  function completions(value) {
    const words = value.split(/\s+/);
    const current = words.at(-1);
    if (words.length === 1) {
      return { current, options: Object.keys(COMMANDS).filter((c) => c.startsWith(current.toLowerCase())) };
    }
    const options = [];
    const cmd = words[0].toLowerCase();
    if (cmd === "open") {
      for (const l of contact.links) options.push(l.name);
      for (const p of [...projects, ...curriculum]) options.push(p.name);
    }
    // Paths: complete the last segment within its directory.
    const slash = current.lastIndexOf("/");
    const base = slash >= 0 ? current.slice(0, slash + 1) : "";
    const node = nodeAt(resolve(base || "."));
    if (node?.type === "dir") {
      for (const [name, child] of Object.entries(node.children)) {
        if (cmd === "cd" && child.type !== "dir") continue;
        if (hidden(name) && !current.slice(base.length).startsWith(".")) continue;
        options.push(base + name + (child.type === "dir" ? "/" : ""));
      }
    }
    const lower = current.toLowerCase();
    return { current, options: [...new Set(options)].filter((o) => o.toLowerCase().startsWith(lower)) };
  }

  function complete() {
    const { current, options } = completions(input.value);
    if (!options.length) return;
    const before = input.value.slice(0, input.value.length - current.length);
    if (options.length === 1) {
      const done = options[0];
      input.value = before + done + (done.endsWith("/") ? "" : " ");
      return;
    }
    // Fill in what all options share; a second Tab lists them.
    let common = options[0];
    for (const o of options) while (!o.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1);
    if (common.length > current.length) input.value = before + common;
    else if (Date.now() - lastTab < 600) {
      print(...promptPieces(), input.value);
      print(options.join("   "));
      scrollDown();
    }
    lastTab = Date.now();
  }

  input.addEventListener("keydown", (e) => {
    if (game) return game.key(e);
    if (e.key === "Tab") {
      e.preventDefault();
      complete();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historyAt > 0) input.value = history[--historyAt];
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      historyAt = Math.min(history.length, historyAt + 1);
      input.value = history[historyAt] ?? "";
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      output.replaceChildren();
    } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
      if (input.selectionStart !== input.selectionEnd) return; // let copy work
      e.preventDefault();
      print(...promptPieces(), input.value + "^C");
      input.value = "";
      scrollDown();
    }
  });

  // Clicking the terminal focuses the prompt, unless you're selecting text.
  screen.addEventListener("click", () => {
    if (!window.getSelection()?.toString()) input.focus({ preventScroll: true });
  });

  // ---------- Quick commands ----------
  for (const cmd of ["help", "whoami", "about", "ls ~/projects", "stack", "contact", "clear"]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = cmd;
    b.addEventListener("click", () => execute(cmd));
    chips.append(b);
  }

  // ---------- Start ----------
  // Types `text` at the prompt and runs it. If the visitor starts typing first, it gives way:
  // its half-typed text goes and theirs takes over.
  let introTyping = false;
  input.addEventListener("beforeinput", () => {
    if (!introTyping) return;
    introTyping = false;
    input.value = "";
  });

  async function typeOut(text) {
    if (reducedMotion) return execute(text);
    introTyping = true;
    for (const ch of text) {
      if (!introTyping) return;
      input.value += ch;
      await sleep(60 + Math.random() * 70);
    }
    await sleep(250);
    if (!introTyping) return;
    introTyping = false;
    input.value = "";
    return execute(text);
  }

  async function start() {
    if (missing) return notFound();
    await sleep(reducedMotion ? 0 : 500);
    await typeOut("whoami");
  }

  function notFound() {
    print(...promptPieces(), `cd ${missing}`);
    err(`cd: ${missing}: No such page`);
    blank();
    print("Nothing lives at that address. Try ", { text: "the portfolio", href: links.portfolio, here: true }, ", ", { text: "help", run: "help" }, " to look around here, or ", { text: "ls ~/projects", run: "ls ~/projects" }, ".");
    blank();
  }

  updatePrompt();
  print({ text: "Hi, I'm Ryan. This is a tiny shell about me.", cls: "bold" });
  print("Type ", { text: "help", cls: "ok", run: "help" }, " to see what you can do, or click any ", { text: "dotted", cls: "run" }, " text to run it.");
  blank();
  if (autofocus) input.focus({ preventScroll: true });
  if (startWhenSeen && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen.disconnect();
        start();
      }
    }, { threshold: 0.4 });
    seen.observe(root);
  } else start();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- The red, yellow and green buttons ----------
// Each button's name, and the animation it plays before leaving (its class in site.css, and how
// long it runs). Minimize and maximize go between the portfolio and the full-screen terminal:
// where the browser can, it morphs the terminal from one page's spot to the other's (a view
// transition, set up in site.css), so those only play their own animation where it can't.
const LIGHTS = [
  { kind: "close", name: "Close", anim: "closing", ms: 240 },
  { kind: "minimize", name: "Minimize", anim: "fading", ms: 200, morphs: true },
  { kind: "maximize", name: "Maximize", anim: "fading", ms: 200, morphs: true },
];
const LEAVING = ["leaving", ...LIGHTS.map((l) => l.anim)];
const morphsBetweenPages = "onpageswap" in window && CSS.supports("view-transition-name: a");

function windowButtons(root, lights) {
  return LIGHTS.map((light) => {
    const spec = lights[light.kind];
    const b = document.createElement("button");
    b.type = "button";
    b.className = `light light-${light.kind}`;
    b.setAttribute("aria-label", spec?.label ?? light.name);
    // One with nowhere to go does nothing (and site.css greys it out on hover).
    if (!spec?.href) {
      b.disabled = true;
      return b;
    }
    b.title = spec.label ?? light.name;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      leave(root, light, spec.href);
    });
    return b;
  });
}

// Plays the button's animation (unless the browser will morph the terminal), then goes to `href`.
async function leave(root, light, href) {
  if (root.classList.contains("leaving")) return;
  root.classList.add("leaving");
  if (!reducedMotion && !(light.morphs && morphsBetweenPages)) {
    root.classList.add(light.anim);
    await sleep(light.ms);
  }
  location.href = href;
}

// Coming back with Back: the browser may restore the page as it was left, mid-animation.
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  for (const t of document.querySelectorAll(".term.leaving")) t.classList.remove(...LEAVING);
});
