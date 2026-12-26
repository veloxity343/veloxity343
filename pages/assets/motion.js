// Scroll motion for the portfolio, the way product pages do it:
// - things fade and grow into place as they come on screen;
// - some things move at a different speed from the page as it scrolls (parallax);
// - in Work, the section holds still while the projects slide past sideways.
// Nothing here for anyone who asks for less motion. The Work rail only on a screen wide enough
// for it; on a narrow one the projects stay a plain list.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 900px)");
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

if (!calm.matches) {
  document.documentElement.classList.add("motion");

  // ---------- Coming on screen ----------
  // A group's members come in one after another.
  // The hero's lines come in once the heading font is in, so the name never shows in a stand-in
  // font of another width first.
  const intro = [...document.querySelectorAll(".hero-text > *")];
  intro.forEach((node, i) => {
    node.classList.add("reveal");
    node.style.setProperty("--i", i);
  });
  document.fonts.load('800 1em "Archivo Display"').finally(() => {
    requestAnimationFrame(() => intro.forEach((node) => node.classList.add("in")));
  });
  setTimeout(() => intro.forEach((node) => node.classList.add("in")), 2500); // the font is slow: show it anyway

  const groups = [
    [".page-head", null],
    ["#about .panel", null],
    [".sub", null],
    ["#contact .welcome > *", null],
  ];
  // The curriculum list comes in all together (one after another) with its title: under the
  // Work rail it's held still on screen, so its lower rows would never scroll far enough up.
  const minis = [...document.querySelectorAll("#curriculum > .mini")];
  const listTitle = document.querySelector("#work .sub");
  minis.forEach((node, i) => {
    node.classList.add("reveal");
    node.style.setProperty("--i", i + 1);
  });
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        if (e.target === listTitle) minis.forEach((node) => node.classList.add("in"));
        seen.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  for (const [selector, most] of groups) {
    [...document.querySelectorAll(selector)].forEach((node, i) => {
      node.classList.add("reveal");
      node.style.setProperty("--i", most ? i % most : i % 4);
      seen.observe(node);
    });
  }

  // ---------- Work: the projects slide past ----------
  const rail = document.getElementById("work-rail");
  const stage = rail.querySelector(".stage");
  const track = rail.querySelector(".cards");
  const items = [...track.children];
  let distance = 0; // how far the projects slide, and so how much further the rail scrolls
  let x = 0; // where they are now, easing toward where the scrolling says

  function layout() {
    const on = wide.matches;
    rail.classList.toggle("pinned", on);
    track.style.transform = "";
    rail.style.height = "";
    for (const item of items) item.style.opacity = item.style.scale = "";
    if (!on) return (distance = 0);
    // Line the first card up with the page's left edge, and the last with its right.
    const page = document.querySelector(".page");
    const inner = page.clientWidth - parseFloat(getComputedStyle(page).paddingLeft) * 2;
    stage.style.setProperty("--rail-pad", `${Math.max(28, (innerWidth - inner) / 2)}px`);
    // The curriculum list sits under the rail, so the whole stage has to fit on screen; on a short
    // window it doesn't, and the projects stay a plain list.
    const kids = [...stage.children];
    const tall = kids.at(-1).getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top;
    if (tall > stage.clientHeight - 16) {
      rail.classList.remove("pinned");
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
  // The hero's words drift up slower than the page and fade, as if further away; section titles
  // run a touch behind their sections.
  const heroText = document.querySelector(".hero-text");
  const titles = [...document.querySelectorAll(".page-head h2")];
  function drift() {
    const y = scrollY;
    const hero = heroText.offsetHeight;
    if (y < hero * 1.5) {
      heroText.style.translate = `0 ${y * 0.14}px`;
      heroText.style.opacity = clamp(1 - y / (hero * 0.75));
    }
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
  addEventListener("resize", () => {
    layout();
    x = through() * distance;
    kick();
  });
  wide.addEventListener("change", () => dispatchEvent(new Event("resize")));
  // Fonts change the cards' sizes once they load.
  document.fonts.ready.then(() => dispatchEvent(new Event("resize")));
  layout();
  x = through() * distance;
  kick();
}
