// Light unless the visitor chose dark, applied before anything is drawn: so a plain script in the
// <head>, not a module (those wait for the page). The switch itself is in theme.js.
(() => {
  let t = null;
  try { t = localStorage.getItem("theme"); } catch {}
  if (t === "dark") document.documentElement.dataset.theme = "dark";
})();
