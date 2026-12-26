// Fills the portfolio from content.js (the same text the terminals use), mounts the terminal,
// and marks the top bar link for the section on screen.
import { session, about, projects, curriculum, contact } from "./content.js";
import { mountShell, profileUrl } from "./shell.js";

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter((c) => c != null));
  return e;
};
const short = (url) => url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
// What the README says I'm building now gets the mustard card.
const NOW = "Detour";

// ---------- Work ----------
// Screenshots kept behind a project's card, like papers in a folder (assets/previews/<file>.webp):
// [file, label on the paper, description].
const PREVIEWS = {
  WattsLeft: [
    ["wattsleft-icons-dark", "Dark taskbar", "WattsLeft's battery icons for controllers, mice, keyboards, headsets and other devices, on a dark taskbar"],
    ["wattsleft-icons-light", "Light taskbar", "The same icons on a light taskbar"],
  ],
  Questodian: [
    ["questodian-dm-screen", "DM screen", "Questodian's DM screen: the navigator on the left, an encounter running in the middle, a stat block on the right"],
    ["questodian-map-editor", "Map editor", "Questodian's map editor, with a dungeon map and tokens"],
    ["questodian-campaign", "Campaign", "Questodian's campaign prep: sessions, scenes and notes"],
    ["questodian-characters", "Characters", "Questodian's party of characters, with hit points, AC and passive perception"],
  ],
  webserv: [["webserv-architecture", "Architecture", "webserv's design: one poll() loop watching the listening and client sockets"]],
};

function projectCard(p) {
  const card = el(
    "a",
    { className: `card${p.name === NOW ? " mustard" : ""}`, href: p.url, target: "_blank", rel: "noopener" },
    p.name === NOW ? el("span", { className: "eyebrow", textContent: "Building now" }) : null,
    el("h3", { textContent: p.name }),
    el("p", { className: "clamp", textContent: p.about.replace(/^In progress\. /, "") }),
    el(
      "div",
      { className: "card-meta" },
      ...p.stack.split(/,\s*/).map((s) => el("span", { className: "tag", textContent: s })),
      el("span", { className: "repo", textContent: "repo ↗" }),
    ),
  );
  const previews = PREVIEWS[p.name];
  if (!previews) return card;
  // Hovering the card fans its papers out above it; each comes out to full size when clicked.
  const papers = previews.map(([file, label, about], i) => {
    const offset = i - (previews.length - 1) / 2;
    const paper = el(
      "button",
      { type: "button", className: "paper", title: `${label}: click to take it out` },
      el("span", { className: "paper-label", textContent: label }),
      el("img", { src: `assets/previews/${file}.webp`, alt: about, loading: "lazy", decoding: "async" }),
    );
    paper.style.cssText = `--x:${offset * 20}px;--r:${offset * 2.5}deg`;
    paper.addEventListener("click", () => takeOut(paper));
    return paper;
  });
  return el("div", { className: "folder" }, card, el("div", { className: "papers" }, ...papers));
}

document.getElementById("project-count").textContent = `${projects.length} projects`;
const projectList = document.getElementById("projects");
projectList.append(...projects.map(projectCard));

// A paper taken out of its folder: it grows from where it was to the middle of the screen, over
// everything, until the visitor clicks outside it (or presses Escape); then it shrinks back into
// its folder.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = () => matchMedia("(hover: none)").matches;
const viewerImg = el("img");
const viewerCaption = el("figcaption");
const viewerFigure = el("figure", {}, viewerImg, viewerCaption);
const viewer = el("dialog", { className: "viewer", ariaLabel: "Screenshot" }, viewerFigure);
document.body.append(viewer);
let outPaper = null;

// The transform that puts the figure (at `to`) over the paper (at `from`): same centre, same width.
function over(paper, to) {
  const from = paper.getBoundingClientRect(); // around it, tilted: its centre is still its centre
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const tilt = getComputedStyle(paper).getPropertyValue("--r") || "0deg";
  return `translate(${dx}px, ${dy}px) rotate(${tilt}) scale(${paper.offsetWidth / to.width})`;
}

// Where a paper is when pulled all the way out of its folder: straight up from where it is now,
// until its bottom clears the top of the card in front of it.
function pulledOut(paper) {
  const rest = getComputedStyle(paper).transform;
  const card = paper.closest(".folder").querySelector(".card").getBoundingClientRect();
  const rise = paper.getBoundingClientRect().bottom - card.top + 10;
  return `translateY(${-rise}px) ${rest === "none" ? "" : rest}`;
}

// One movement in two parts, out of the folder and on to the middle (or back): the first ends
// moving and the second starts at that speed, so it reads as one smooth throw.
const SPEEDING_UP = "cubic-bezier(0.45, 0, 0.85, 0.5)";
const SLOWING_DOWN = "cubic-bezier(0.15, 0.5, 0.25, 1)";

async function takeOut(paper) {
  if (outPaper) return;
  outPaper = paper;
  const img = paper.querySelector("img");
  viewerImg.src = img.currentSrc || img.src;
  viewerImg.alt = img.alt;
  viewerCaption.replaceChildren(el("span", { textContent: img.alt }), el("span", { className: "hint", textContent: `${touch() ? "tap" : "click"} outside to put it back` }));
  const decoded = viewerImg.decode().catch(() => {});
  let lift;
  if (!reducedMotion) {
    lift = paper.animate([{ transform: pulledOut(paper) }], { duration: 220, easing: SPEEDING_UP, fill: "forwards" });
    await lift.finished;
  }
  await decoded;
  viewer.showModal();
  if (!reducedMotion) {
    // From the paper, tilt and all, straightening as it comes.
    const start = over(paper, viewerFigure.getBoundingClientRect());
    viewerFigure.animate([{ transform: start }, { transform: "none" }], { duration: 720, easing: SLOWING_DOWN });
    viewer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, pseudoElement: "::backdrop" });
  }
  paper.classList.add("out");
  lift?.cancel();
}

async function putBack() {
  const paper = outPaper;
  if (!paper || viewer.classList.contains("closing")) return;
  viewer.classList.add("closing");
  if (!reducedMotion) {
    // The way it came: back to just above its folder, then down behind the card.
    const out = pulledOut(paper);
    const lift = paper.animate([{ transform: out }], { duration: 1, fill: "forwards" });
    lift.finish();
    const home = over(paper, viewerFigure.getBoundingClientRect());
    paper.classList.remove("out"); // waiting above the folder, under the dimming, to take over
    viewer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, pseudoElement: "::backdrop", fill: "forwards" });
    await viewerFigure.animate(
      [{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.85 }, { transform: home, opacity: 0 }],
      { duration: 420, easing: SPEEDING_UP, fill: "forwards" },
    ).finished;
    lift.cancel();
    paper.animate([{ transform: out, offset: 0 }], { duration: 360, easing: SLOWING_DOWN });
  }
  viewer.close();
  for (const a of viewer.getAnimations({ subtree: true })) a.cancel(); // drop the held last frames
  viewer.classList.remove("closing");
  paper.classList.remove("out");
  outPaper = null;
}

// The dialog fills the screen; a click on it that isn't on the picture is outside.
viewer.addEventListener("click", (e) => {
  if (!viewerFigure.contains(e.target)) putBack();
});
viewer.addEventListener("cancel", (e) => {
  e.preventDefault();
  putBack();
});

// On a touch screen there's no hovering, so a first tap on a card with papers fans them out the
// way hovering would, and a second tap follows it to the repo. A tap on a paper of an open card
// takes the paper out; a tap anywhere else closes the card. A card without papers just goes to
// its repo.
document.addEventListener("click", (e) => {
  if (!touch() || viewer.open) return;
  const item = e.target.closest("#projects > .folder");
  const current = projectList.querySelector(":scope > .open");
  if (current && current !== item) current.classList.remove("open");
  if (!item || item.classList.contains("open")) return; // a second tap goes ahead
  if (e.target.closest(".paper")) return;
  e.preventDefault();
  item.classList.add("open");
});

document.getElementById("curriculum").append(
  ...curriculum.map((p) =>
    el(
      "a",
      { className: "mini", href: p.url, target: "_blank", rel: "noopener" },
      el("strong", { textContent: p.name }),
      el("span", { className: "muted", textContent: p.about }),
      el("span", { className: "tag", textContent: p.stack }),
    ),
  ),
);

// ---------- About ----------
document.getElementById("about-list").append(...about.map((a) => el("li", { textContent: a })));
const stack = session.find((s) => s.cmd.includes("stack"))?.out ?? [];
document.getElementById("stack").append(
  ...stack.map(([[label], [values]]) =>
    el(
      "div",
      { className: "stack-row" },
      el("dt", { className: "eyebrow", textContent: label.trim() }),
      el("dd", {}, ...values.split(" · ").map((v) => el("span", { className: "tag", textContent: v }))),
    ),
  ),
);

// ---------- Contact ----------
document.getElementById("contact-text").textContent = contact.text;
document.getElementById("contact-links").append(
  ...contact.links.map((l, i) =>
    el("a", { className: `btn${i === 0 ? " primary" : ""}`, href: l.url, target: "_blank", rel: "noopener", textContent: `${l.label} ↗` }),
  ),
);

// ---------- Terminal ----------
const full = el("a", { className: "btn small", href: "aboutme/", textContent: "Full screen ↗", title: "Open the terminal on its own page" });
mountShell(document.getElementById("terminal"), {
  startWhenSeen: true,
  extra: full,
  lights: {
    close: { href: profileUrl, label: "Close: back to Ryan's GitHub" },
    maximize: { href: "aboutme/", label: "Maximize: open the full-screen terminal" },
  },
});

// ---------- Top bar: which section is on screen ----------
// The one whose top has passed a line a third of the way down the window; none at the very top.
// Only links to sections of this page count (Terminal goes to the full-screen page).
const links = [...document.querySelectorAll('.modes a[href^="#"]')];
const targets = links.map((a) => document.querySelector(a.getAttribute("href")));
function mark() {
  const line = innerHeight / 3;
  let current = -1;
  targets.forEach((t, i) => {
    if (t && t.getBoundingClientRect().top <= line) current = i;
  });
  // At the bottom of the page the last section counts, even if it's short.
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = targets.length - 1;
  links.forEach((a, i) => a.classList.toggle("on", i === current));
}
addEventListener("scroll", mark, { passive: true });
addEventListener("resize", mark);
mark();
