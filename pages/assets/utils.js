// Small helpers shared by the site's scripts. None of them knows anything about a particular
// page.

// ---------- The visitor ----------
/** Whether they've asked for less motion. */
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Whether they're on a touch screen, with nothing to hover with. */
export const touchScreen = () => matchMedia("(hover: none)").matches;

// ---------- Values and time ----------
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- The page ----------
/** Makes an element: el("a", { href, className }, ...children). Null children are left out. */
export function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter((c) => c != null));
  return e;
}

/** Runs `fn` once, when `share` (0 to 1) of `node` is first on screen. */
export function whenSeen(node, fn, share = 0) {
  if (!("IntersectionObserver" in window)) return fn();
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    fn();
  }, { threshold: share });
  seen.observe(node);
}

/**
 * Calls `fn` on a click anywhere in `area` that isn't on one of `insides`. Selecting text in one
 * and letting go outside doesn't count.
 */
export function onClickOutside(area, insides, fn) {
  const outside = (e) => !insides.some((node) => e.composedPath().includes(node));
  let pressedOutside = false;
  // On the way down, as some buttons keep their clicks to themselves.
  area.addEventListener("pointerdown", (e) => (pressedOutside = outside(e)), true);
  area.addEventListener("click", (e) => {
    if (pressedOutside && outside(e)) fn();
  }, true);
}

/** Calls `tap` as `node` is pressed, and `swipe` with "up", "down", "left" or "right" after a drag. */
export function onSwipe(node, { tap = () => {}, swipe }) {
  let from = null;
  node.style.touchAction = "none"; // the page doesn't scroll instead
  node.addEventListener("pointerdown", (e) => {
    from = [e.clientX, e.clientY];
    tap();
  });
  node.addEventListener("pointerup", (e) => {
    if (!from) return;
    const dx = e.clientX - from[0];
    const dy = e.clientY - from[1];
    from = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  });
}

/** A canvas `width` × `height` in CSS pixels, sharp at `ratio` device pixels each. */
export function makeCanvas(width, height, ratio = devicePixelRatio || 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  return { canvas, ctx, width, height };
}

// ---------- Kept between visits ----------
// Text saved in the visitor's browser. Where saving is blocked, nothing is kept and nothing breaks.
export function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function remember(key, value) {
  try { localStorage.setItem(key, String(value)); } catch {}
}

// ---------- Bringing something to the middle of the screen ----------
// Over everything else, then back where it came from. Used by the project previews (portfolio.js) and the chat form (chat.js). Each is a
// full-screen <dialog class="viewer"> with the thing itself (the "figure") in the middle.

// A movement that speeds up as it leaves and one that slows as it arrives; one after the other
// they read as a single smooth throw.
export const SPEEDING_UP = "cubic-bezier(0.45, 0, 0.85, 0.5)";
export const SLOWING_DOWN = "cubic-bezier(0.15, 0.5, 0.25, 1)";

// The keyframe that lays the figure over something `w` by `h` whose centre is at `x`, `y`,
// tilted or not. `box` is what the figure is positioned in (its dialog). The figure is cropped to that shape (from the right or the bottom), and that
// part is fitted to it. Otherwise a figure of a different shape would land as a strip in the
// middle of it.
export function layOver(box, figure, { x, y, w: pw, h: ph, tilt = 0 }) {
  // Where the figure sits when still, whatever it's in the middle of doing.
  const at = box.getBoundingClientRect();
  const fig = { left: at.left + figure.offsetLeft, top: at.top + figure.offsetTop };
  const [fw, fh] = [figure.offsetWidth, figure.offsetHeight];
  const wide = fw / fh > pw / ph;
  const [w, h] = wide ? [(fh * pw) / ph, fh] : [fw, (fw * ph) / pw];
  const scale = pw / w;
  // Where the kept part's centre ends up, measured from the figure's, once scaled and tilted.
  const [ox, oy] = [(scale * (w - fw)) / 2, (scale * (h - fh)) / 2];
  const a = (tilt * Math.PI) / 180;
  const [rx, ry] = [ox * Math.cos(a) - oy * Math.sin(a), ox * Math.sin(a) + oy * Math.cos(a)];
  const dx = x - (fig.left + fw / 2) - rx;
  const dy = y - (fig.top + fh / 2) - ry;
  return {
    transform: `translate(${dx}px, ${dy}px) rotate(${tilt}deg) scale(${scale})`,
    clipPath: `inset(0 ${fw - w}px ${fh - h}px 0 round ${8 / scale}px)`,
  };
}

// The figure as it's drawn right now, maybe halfway through a movement, as a keyframe that can
// move to one like `frame`.
export function asDrawn(figure, frame, rest) {
  const style = getComputedStyle(figure);
  const now = Object.fromEntries(Object.keys(frame).map((k) => [k, style[k]]));
  if (now.clipPath === "none") now.clipPath = rest.clipPath;
  return now;
}

// The figure growing into place from the keyframe `from`, and shrinking away to `to` from
// wherever it is (it may still be growing). Shrunk, it holds its last frame until the animation is
// cancelled.
export function grow(figure, from, rest, ms = 720) {
  if (!reducedMotion) figure.animate([from, rest], { duration: ms, easing: SLOWING_DOWN });
}
export async function shrink(figure, to, rest, ms = 420) {
  if (reducedMotion) return;
  const now = asDrawn(figure, to, rest);
  for (const a of figure.getAnimations()) a.cancel();
  await figure.animate([now, to], { duration: ms, easing: SPEEDING_UP, fill: "forwards" }).finished;
}

// Out to the middle, as the page behind dims. `from` is worked out once the dialog is open, as it
// depends on where the figure sits in it; `rest` is the figure at rest.
export function bringOut(dialog, figure, from, rest) {
  dialog.showModal();
  if (reducedMotion) return;
  grow(figure, from(), rest());
  dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, pseudoElement: "::backdrop" });
}

// Back again, holding the last frame until `shut`.
export async function sendBack(dialog, figure, to, rest) {
  if (reducedMotion) return;
  const gone = shrink(figure, to, rest);
  dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, pseudoElement: "::backdrop", fill: "forwards" });
  await gone;
}

export function shut(dialog) {
  dialog.close();
  for (const a of dialog.getAnimations({ subtree: true })) a.cancel(); // drop the held last frames
}

// Clicking outside the figure, or pressing Escape, puts it back.
export function onLeave(dialog, figure, leave) {
  onClickOutside(dialog, [figure], leave);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    leave();
  });
}
