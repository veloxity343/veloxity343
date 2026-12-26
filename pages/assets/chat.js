// The chat button in the bottom right corner of the portfolio: it opens a short form whose
// message lands in my inbox. The form can also be brought to the middle of the screen, from
// there or from the Contact section. The page never holds my address. It sends the message to
// Web3Forms (web3forms.com) with the key below, and only they know which inbox the key is for.
// The key is meant to be public; all it can do is send a message to that inbox.
const ACCESS_KEY = "f27d22dd-ceb1-493b-9b40-4d49c509f410";
const ENDPOINT = "https://api.web3forms.com/submit";

import {
  asDrawn, bringOut, el, grow, layOver, onClickOutside, onLeave, sendBack, shrink, shut, touchScreen,
} from "./utils.js";

// A check for bots (hcaptcha.com) before each message goes. It loads only once someone presses
// Send, so nobody else's visit involves it. The key is the one Web3Forms gives its free plan.
const CAPTCHA_KEY = "50b2fe65-b00b-4b9e-ad62-3ba471098be2";
const CAPTCHA = "https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off&onload=captchaReady";

const field = (label, control) => el("label", { className: "field" }, el("span", { textContent: label }), control);

function mount() {
  const name = el("input", { type: "text", name: "name", required: true, maxLength: 100, autocomplete: "name" });
  const email = el("input", { type: "email", name: "email", required: true, maxLength: 200, autocomplete: "email", placeholder: "so I can write back" });
  const message = el("textarea", { name: "message", required: true, maxLength: 5000, rows: 5 });
  // Out of sight for people; a bot that ticks everything gives itself away.
  const trap = el("input", { type: "checkbox", name: "botcheck", tabIndex: -1, hidden: true });
  trap.setAttribute("aria-hidden", "true");
  const send = el("button", { type: "submit", className: "btn primary", textContent: "Send" });
  const status = el("p", { className: "chat-status" });
  status.setAttribute("role", "status");
  const elsewhere = (href, textContent) => el("a", { href, textContent, target: "_blank", rel: "noopener" });
  const notice = el(
    "p", { className: "chat-notice" },
    "Protected by hCaptcha: its ", elsewhere("https://www.hcaptcha.com/privacy", "privacy policy"), " and ", elsewhere("https://www.hcaptcha.com/terms", "terms"), " apply.",
  );
  const form = el("form", {}, field("Name", name), field("Email", email), field("Message", message), trap, send, notice);

  const again = el("button", { type: "button", className: "btn", textContent: "Write another" });
  const sent = el("div", { className: "chat-sent", hidden: true }, el("p", { className: "hand", textContent: "thanks!" }), again);

  const close = el("button", { type: "button", className: "icon-btn", ariaLabel: "Close" });
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const size = el("button", { type: "button", className: "icon-btn" });
  size.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path class="grow-icon" d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/><path class="shrink-icon" d="M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7"/></svg>';
  const panel = el(
    "section",
    { className: "chat-panel", id: "chat-panel", ariaLabel: "Send me a message", hidden: true },
    el("div", { className: "chat-head" }, el("strong", { textContent: "Send me a message" }), size, close),
    form,
    sent,
    status,
  );
  const fab = el("button", { type: "button", className: "chat-fab", ariaLabel: "Send me a message", title: "Send me a message" });
  fab.setAttribute("aria-controls", panel.id);
  fab.setAttribute("aria-expanded", "false");
  fab.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7.5L7 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 10.8h.01M12 10.8h.01M16 10.8h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const chat = el("div", { className: "chat" }, panel, fab);
  document.body.append(chat);

  // In the middle of the screen the same panel sits in a dialog instead, so whatever has been
  // written goes with it.
  const dialog = el("dialog", { className: "viewer chat-viewer", ariaLabel: "Send me a message" });
  document.body.append(dialog);
  const puzzleBox = el("div", { className: "puzzle" });
  const puzzle = el("dialog", { className: "viewer", ariaLabel: "Check that you're not a bot" }, puzzleBox);
  const checkbox = el("div", { hidden: true }); // hCaptcha wants somewhere for its tick box, though it's never shown
  document.body.append(puzzle, checkbox);
  const opener = el("button", { type: "button", className: "btn", textContent: "Send a message" });
  document.getElementById("contact-links").append(opener);
  let cameFrom = null; // what the panel was brought to the middle from: `opener`, or `fab` for the corner
  let cornerWas = null; // the panel's size in the corner, if it came from there
  let leaving = false;
  let closing = null; // while it shrinks into its button in the corner
  const inMiddle = () => panel.parentElement === dialog;
  const isOpen = () => !panel.hidden && !closing;

  // On a touch screen, focusing a field would throw the keyboard up over the form.
  function focusForm() {
    if (!form.hidden && !touchScreen()) (name.value ? message : name).focus();
  }
  function label() {
    size.ariaLabel = size.title = inMiddle() ? "Minimise" : "Expand";
    fab.setAttribute("aria-expanded", String(isOpen() && !inMiddle()));
  }
  label();

  // Done closing, or closing no longer: the panel is itself again, hidden or not.
  function settle(hidden) {
    closing = null;
    panel.inert = false;
    panel.hidden = hidden;
    for (const a of panel.getAnimations()) a.cancel();
  }

  // In the corner the panel grows out of its button and shrinks back into it. Closing only hides
  // it, so a half-written message is still there on opening it again.
  async function toggle(open, refocus = true) {
    if (open) {
      const from = closing && asDrawn(panel, { transform: "", clipPath: "", opacity: "" }, { clipPath: uncropped });
      settle(false);
      const frame = from || overButton(fab, chat);
      grow(panel, frame, like(frame), 420);
      label();
      return focusForm();
    }
    const mine = (closing = {});
    panel.inert = true; // nothing in it can be used on its way out
    label();
    if (refocus) fab.focus();
    await shrink(panel, overButton(fab, chat), { clipPath: uncropped }, 280).catch(() => {});
    if (closing === mine) settle(true); // unless it was opened again meanwhile
  }

  // Between the corner and the middle the panel changes size rather than scale, so its text stays
  // the same size and it lands exactly as it will stay. The dialog keeps it centred meanwhile.
  function inCorner({ width, height }) {
    const corner = chat.getBoundingClientRect();
    const [x, y] = [corner.right - width / 2, corner.bottom - fab.offsetHeight - 10 - height / 2];
    const middle = dialog.getBoundingClientRect();
    return {
      transform: `translate(${x - middle.left - middle.width / 2}px, ${y - middle.top - middle.height / 2}px)`,
      width: `${width}px`,
      height: `${height}px`,
      padding: "14px",
    };
  }
  // Coming from a button it grows out of it, and it fades as it goes back in. (The corner's button
  // turns, so its own size, not the space it takes up.)
  function overButton(button, box = dialog) {
    const r = button.getBoundingClientRect();
    const [w, h] = [button.offsetWidth, button.offsetHeight];
    return { ...layOver(box, panel, { x: r.left + r.width / 2, y: r.top + r.height / 2, w, h }), opacity: 0 };
  }
  const uncropped = "inset(-60px -60px -60px -60px round 14px)"; // with room for its shadow
  const atRest = () => ({
    transform: "none",
    clipPath: uncropped,
    opacity: 1,
    width: `${panel.offsetWidth}px`,
    height: `${panel.offsetHeight}px`,
    padding: getComputedStyle(panel).padding,
  });
  // Only what both ends mention can move.
  const like = (frame) => Object.fromEntries(Object.entries(atRest()).filter(([k]) => k in frame));
  const cornerSize = () => ({ width: panel.offsetWidth, height: panel.offsetHeight });

  function expand(button) {
    if (inMiddle()) return;
    const corner = (cornerWas = isOpen() ? cornerSize() : null);
    cameFrom = corner ? fab : button;
    settle(false);
    dialog.append(panel);
    label();
    let frame;
    bringOut(dialog, panel, () => (frame = corner ? inCorner(corner) : overButton(button)), () => like(frame));
    focusForm();
  }

  // Out of the middle: to the open panel in the corner, or away into a button.
  async function leave(toCorner, button) {
    if (!inMiddle() || leaving) return;
    leaving = true;
    let frame;
    if (toCorner) {
      // Its size there, measured by putting it there for a moment (nothing is drawn in between);
      // or, while it's still growing and can't be measured, the size it had.
      let corner = cornerWas;
      if (!corner || !panel.getAnimations().length) {
        chat.prepend(panel);
        corner = cornerSize();
        dialog.append(panel);
      }
      frame = inCorner(corner);
    } else frame = overButton(button);
    await sendBack(dialog, panel, frame, { clipPath: uncropped }).catch(() => {});
    panel.hidden = !toCorner;
    shut(dialog); // while the panel is still in it, so its last frame is dropped too
    chat.prepend(panel);
    leaving = false;
    label();
    if (toCorner) focusForm();
    else button.focus({ preventScroll: true });
  }
  // Only the minimise button takes it back to the corner; anything else closes it, into the button
  // it was opened from.
  const closeMiddle = () => leave(false, cameFrom);

  fab.addEventListener("click", () => toggle(!isOpen()));
  opener.addEventListener("click", () => expand(opener));
  size.addEventListener("click", () => (inMiddle() ? leave(true) : expand(fab)));
  close.addEventListener("click", () => (inMiddle() ? closeMiddle() : toggle(false)));
  onLeave(dialog, panel, closeMiddle);
  // The same in the corner; whatever was clicked keeps the focus. (`opener` brings the open panel
  // to the middle instead.)
  onClickOutside(document, [chat, dialog, opener, puzzle], () => {
    if (isOpen() && !inMiddle()) toggle(false, false);
  });
  // The browser can insist on closing a dialog (Escape pressed twice): tidy up after it.
  dialog.addEventListener("close", () => {
    if (inMiddle() && !leaving) closeMiddle();
  });
  chat.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) toggle(false);
  });

  // The check passes most people unseen, or shows a puzzle: in a dialog of its own, over the form
  // wherever that is. Gives the pass to send along with the message.
  let captcha = null; // the check, once loaded: its id
  function loadCaptcha() {
    return new Promise((resolve, reject) => {
      const script = el("script", { src: CAPTCHA, async: true });
      const fail = () => {
        script.remove();
        reject(new Error("the check didn't load"));
      };
      const late = setTimeout(fail, 15000);
      script.onerror = fail;
      window.captchaReady = () => {
        clearTimeout(late);
        resolve(window.hcaptcha.render(checkbox, {
          sitekey: CAPTCHA_KEY,
          size: "invisible",
          theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
          "challenge-container": puzzleBox,
          "open-callback": () => puzzle.open || puzzle.showModal(),
        }));
      };
      document.head.append(script);
    });
  }
  async function passCheck() {
    captcha ??= await loadCaptcha();
    try {
      return (await window.hcaptcha.execute(captcha, { async: true })).response;
    } finally {
      puzzle.close();
    }
  }
  // Leaving the puzzle gives up on sending, for now.
  onLeave(puzzle, puzzleBox, () => window.hcaptcha.close(captcha));

  function say(text, bad = false) {
    status.textContent = text;
    status.classList.toggle("bad", bad);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    // Spaces alone would pass the browser's own check.
    const blank = [name, message].find((f) => !f.value.trim());
    if (blank) {
      say("Please fill in your name and a message.", true);
      return blank.focus();
    }
    send.disabled = true;
    send.textContent = "Sending…";
    say("");
    try {
      const pass = await passCheck();
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: `Portfolio message from ${name.value.trim()}`,
          name: name.value.trim(),
          email: email.value.trim(), // replying to the message goes here
          message: message.value.trim(),
          botcheck: trap.checked,
          "h-captcha-response": pass,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const reply = await res.json();
      if (!res.ok || !reply.success) throw new Error(`refused (${res.status})`);
      message.value = "";
      form.hidden = true;
      sent.hidden = false;
      say("Your message is on its way. I'll reply by email.");
      if (isOpen()) again.focus();
    } catch (why) {
      // What they wrote stays put. (hCaptcha gives its reasons as plain words.)
      const left = why === "challenge-closed" || why === "challenge-expired";
      say(left ? "Not sent: the check wasn't finished. Press Send to try again." : "That didn't send. Please try again, or message me on LinkedIn.", true);
    } finally {
      send.disabled = false;
      send.textContent = "Send";
    }
  });
  again.addEventListener("click", () => {
    sent.hidden = true;
    form.hidden = false;
    say("");
    message.focus();
  });
}

// Without a key nothing could be sent, so the button only shows while working on the page locally.
if (ACCESS_KEY || ["localhost", "127.0.0.1"].includes(location.hostname)) mount();
