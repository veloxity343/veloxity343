// The light/dark switch in the top bar. The page's <head> applies the saved choice (light if
// none) before anything is drawn; this only handles the button.
import { remember } from "./utils.js";

const root = document.documentElement;

function show() {
  const dark = root.dataset.theme === "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1b1a18" : "#e4e0d6");
  for (const b of document.querySelectorAll("[data-theme-toggle]")) {
    b.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    b.title = b.getAttribute("aria-label");
  }
}

for (const b of document.querySelectorAll("[data-theme-toggle]")) {
  b.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    remember("theme", next);
    show();
  });
}
show();
