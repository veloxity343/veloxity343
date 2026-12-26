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
document.getElementById("project-count").textContent = `${projects.length} projects`;
document.getElementById("projects").append(
  ...projects.map((p) =>
    el(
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
    ),
  ),
);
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
