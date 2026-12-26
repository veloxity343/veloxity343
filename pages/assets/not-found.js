// GitHub Pages shows this page for any address under the site that doesn't exist, at that
// address: so every link here is absolute.
import { mountShell, profileUrl } from "./shell.js";
let missing = location.pathname;
try { missing = decodeURIComponent(missing); } catch {}
mountShell(document.getElementById("terminal"), {
  autofocus: true,
  links: { portfolio: "/veloxity343/" },
  missing,
  lights: {
    close: { href: profileUrl, label: "Close: back to GitHub" },
    minimize: { href: "/veloxity343/", label: "Minimize: back to the portfolio" },
    maximize: { href: "/veloxity343/aboutme/", label: "Maximize: open the full-screen terminal" },
  },
});
