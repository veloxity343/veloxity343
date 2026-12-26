// Scroll motion for the portfolio, the way product pages do it:
// - each section's pieces fade and grow into place as it comes on screen, and fade as it goes;
// - some things move at a different speed from the page as it scrolls (parallax);
// - in Work, the section holds still while the projects slide past sideways.
// Nothing here for anyone who asks for less motion. The Work rail needs the section to fit on
// screen while it slides: on a phone the curriculum list goes below it instead, and on a window
// too short even for that, the projects stay a plain list.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

if (!calm.matches) {
  document.documentElement.classList.add("motion");

  // ---------- Coming on screen, and going ----------
  // Every section works the same way: while it holds the middle of the screen its pieces are in,
  // fading and growing into place one after another; once it moves off the middle (scrolling
  // either way) they fade out, and they come in again whenever it's back. The middle is a thin
  // band across the screen, so it's one section at a time: one goes while it's still in sight,
  // as the next arrives. They come in from the side the section arrives from: scrolling down, it
  // rises from below, so its bottom row comes in first and the rest follow upward; scrolling up,
  // its top row first and on down. (Pieces side by side are one row, and come in together.)
  const PIECES = ".hero-text > *, .page-head, .panel, .cards, .rail-bar, .sub, .mini, .welcome > *";
  const sections = [...document.querySelectorAll(".hero, .section")].map((section) => {
    const pieces = [...section.querySelectorAll(PIECES)];
    pieces.forEach((node) => node.classList.add("reveal"));
    return { section, pieces, showing: false };
  });
  // Number the rows, from the top or from the bottom.
  function order(s, fromBelow) {
    const tops = s.pieces.map((node) => Math.round(node.getBoundingClientRect().top));
    const rows = [...new Set(tops)].sort((a, b) => a - b).reduce((list, top) => {
      if (!list.length || top - list.at(-1) > 12) list.push(top); // within a few pixels: one row
      return list;
    }, []);
    s.pieces.forEach((node, i) => {
      let row = rows.findLastIndex((top) => tops[i] >= top - 12);
      if (fromBelow) row = rows.length - 1 - row;
      node.style.setProperty("--i", Math.min(row, 10));
    });
  }
  // The hero waits for the heading font, so the name never shows in a stand-in font of another
  // width first (a slow font is given up on after a while).
  let fontIn = false;
  const show = (s) => s.pieces.forEach((node) => node.classList.toggle("in", s.showing && fontIn));
  const fonts = Promise.race([document.fonts.load('800 1em "Archivo Display"'), new Promise((r) => setTimeout(r, 2500))]);
  fonts.catch(() => {}).finally(() => {
    fontIn = true;
    requestAnimationFrame(() => sections.forEach(show));
  });
  const middle = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const s = sections.find((x) => x.section === e.target);
        if (e.isIntersecting && !s.showing) {
          // Below the middle, mostly: it's come up from below.
          const r = e.boundingClientRect;
          order(s, (r.top + r.bottom) / 2 > innerHeight / 2);
        }
        s.showing = e.isIntersecting;
        show(s);
      }
    },
    { rootMargin: "-45% 0px -45% 0px" },
  );
  for (const s of sections) middle.observe(s.section);

  // ---------- Work: the projects slide past ----------
  const rail = document.getElementById("work-rail");
  const stage = rail.querySelector(".stage");
  const track = rail.querySelector(".cards");
  const items = [...track.children];
  let distance = 0; // how far the projects slide, and so how much further the rail scrolls
  let x = 0; // where they are now, easing toward where the scrolling says

  const topbar = document.querySelector(".topbar");
  const list = [stage.querySelector(".sub"), stage.querySelector("#curriculum")]; // the curriculum
  // Everything in the stage, top to bottom, against the room it has while it's held still.
  const fits = () => {
    const kids = [...stage.children];
    return kids.at(-1).getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top <= stage.clientHeight - 16;
  };

  function layout() {
    rail.classList.add("pinned");
    track.style.transform = "";
    rail.style.height = "";
    for (const item of items) item.style.opacity = item.style.scale = "";
    // Held just under the top bar, which on a phone wraps onto two lines.
    stage.style.setProperty("--pin-top", `${topbar.offsetHeight}px`);
    // Line the first card up with the page's left edge, and the last with its right.
    const page = document.querySelector(".page");
    const gutter = parseFloat(getComputedStyle(page).paddingLeft);
    stage.style.setProperty("--rail-pad", `${Math.max(gutter, (innerWidth - (page.clientWidth - gutter * 2)) / 2)}px`);
    // The curriculum list under the rail if it all fits on screen, otherwise just after it; and if
    // even the projects alone don't fit, no rail.
    stage.append(...list);
    if (!fits()) rail.after(...list);
    if (!fits()) {
      rail.classList.remove("pinned");
      stage.append(...list);
      return (distance = 0);
    }
    distance = Math.max(0, track.scrollWidth - stage.clientWidth + parseFloat(getComputedStyle(stage).paddingLeft) * 2);
    rail.style.height = `${stage.offsetHeight + distance}px`;
  }

  // How far through the rail the scrolling is, 0 to 1.
  const through = () => {
    // The stage starts at the rail's top, and holds still once that reaches the top bar.
    const pin = parseFloat(getComputedStyle(stage).top) || 0;
    return distance ? clamp((pin - rail.getBoundingClientRect().top) / distance) : 0;
  };

  function slide(progress) {
    rail.style.setProperty("--progress", progress);
    track.style.transform = `translate3d(${-x}px, 0, 0)`;
    // Each card grows into place as it comes in from the right, and its title runs a little ahead
    // of it, like something nearer.
    for (const item of items) {
      const r = item.getBoundingClientRect();
      const arriving = clamp((innerWidth - r.left) / (r.width * 1.2));
      item.style.opacity = 0.25 + 0.75 * arriving;
      item.style.scale = 0.9 + 0.1 * arriving;
      const title = item.querySelector("h3");
      if (title) title.style.translate = `${((r.left + r.width / 2 - innerWidth / 2) / innerWidth) * -18}px 0`;
    }
  }

  // A card reached by Tab is slid into view.
  // Only for the keyboard: a click focuses what it clicks too (a preview, or one handed back focus
  // as it's put away), and that's already on screen.
  track.addEventListener("focusin", (e) => {
    if (!distance || !e.target.matches(":focus-visible") || document.querySelector("dialog[open]")) return;
    const item = items.find((i) => i.contains(e.target));
    const r = item.getBoundingClientRect();
    if (r.left >= 0 && r.right <= innerWidth) return; // on screen already
    const offset = item.offsetLeft + item.offsetWidth / 2 - stage.clientWidth / 2;
    const pin = parseFloat(getComputedStyle(stage).top) || 0;
    const top = rail.getBoundingClientRect().top + scrollY - pin + clamp(offset, 0, distance);
    scrollTo({ top, behavior: "instant" });
    x = clamp(offset, 0, distance);
  });

  // ---------- Parallax ----------
  // The hero's words drift up slower than the page, as if further away, where the terminal is
  // beside them (on a narrow screen it's below them, and they'd drift down under it); section
  // titles run a touch behind their sections.
  const heroText = document.querySelector(".hero-text");
  const sideBySide = matchMedia("(min-width: 981px)"); // as .hero's columns in site.css
  const titles = [...document.querySelectorAll(".page-head h2")];
  function drift() {
    const y = scrollY;
    const hero = heroText.offsetHeight;
    if (!sideBySide.matches) heroText.style.translate = "";
    else if (y < hero * 1.5) heroText.style.translate = `0 ${y * 0.14}px`;
    for (const t of titles) {
      const r = t.getBoundingClientRect();
      t.style.translate = `0 ${((r.top + r.height / 2 - innerHeight / 2) / innerHeight) * 26}px`;
    }
  }

  // ---------- One frame at a time ----------
  // The rail eases toward where the scrolling says, so a mouse wheel's steps come out smooth.
  let running = false;
  function frame() {
    const progress = through();
    const target = progress * distance;
    x += (target - x) * 0.16;
    if (Math.abs(target - x) < 0.3) x = target;
    if (distance) slide(progress);
    drift();
    running = Math.abs(target - x) > 0;
    if (running) requestAnimationFrame(frame);
  }
  const kick = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  };
  addEventListener("scroll", kick, { passive: true });
  const relayout = () => {
    seen = [innerWidth, innerHeight];
    layout();
    x = through() * distance;
    kick();
  };
  // A phone's browser bars slide away and back as the page scrolls, and each time is a resize;
  // laying out again then would jump the page under the finger. The rail's held stage is sized
  // to the screen with the bars showing, so only a new width or a real change of height (the
  // phone turned, the window resized) needs a new layout.
  let seen = [innerWidth, innerHeight];
  addEventListener("resize", () => {
    if (innerWidth !== seen[0] || Math.abs(innerHeight - seen[1]) > 160) relayout();
  });
  // Fonts change the cards' sizes once they load.
  document.fonts.ready.then(relayout);
  relayout();
}
