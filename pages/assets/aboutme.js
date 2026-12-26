// The full-screen terminal at /aboutme/. (Its links are from that page.)
import { mountShell, profileUrl } from "./shell.js";
mountShell(document.getElementById("terminal"), {
  autofocus: true,
  pageTitle: true,
  links: { portfolio: "../" },
  lights: {
    close: { href: profileUrl, label: "Close: back to GitHub" },
    minimize: { href: "../", label: "Minimize: back to the portfolio" },
    // Already full screen: for now, green does what yellow does.
    maximize: { href: "../", label: "Exit full screen: back to the portfolio" },
  },
});
