// Ends the session when nobody has done anything for `idle_seconds` (10 minutes).
import { api, SIGNED_OUT } from "../api/client";
import { LAST_ACTIVE, markActive, secondsIdle, SIGNED_OUT_MARK } from "./lastActive";
import { endIdle, endLost, useSession } from "./session";

const INPUT = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove", "scroll"];

let lastInput = 0;
let untold = false; // there was activity that the server doesn't know about
let lastTold = 0;

/** Call once, when the app starts. */
export function watchActivity() {
  // "capture" also catches what happens inside dialogs and the reader.
  for (const name of INPUT) window.addEventListener(name, onInput, { capture: true, passive: true });

  // Timers stop while a laptop sleeps and are slow in background tabs, so also check on coming back.
  // Every check compares times, so a late one still gives the right answer.
  setInterval(check, 1000);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);

  window.addEventListener(SIGNED_OUT, endLost);
  window.addEventListener("storage", onOtherTab);
  // The back button can bring back a page as it was when it was left, from before signing out.
  window.addEventListener("pageshow", (e) => e.persisted && window.location.reload());
}

/** The person is still there, or an upload is still moving. */
export function stillHere() {
  check(); // first, or moving the mouse after a night of sleep would bring the session back
  if (!useSession.getState().me?.role) return;
  markActive();
  untold = true;
  check();
}

function onInput() {
  if (Date.now() - lastInput < 1000) return;
  lastInput = Date.now();
  check();
  // While the warning is open only its button counts, so a click meant for it can't land on the page.
  if (useSession.getState().secondsLeft === null) stillHere();
}

function check() {
  const { me, secondsLeft } = useSession.getState();
  if (!me?.role) return;

  const left = me.idle_seconds - secondsIdle();
  if (left <= 0) {
    endIdle();
    return;
  }
  const minute = me.idle_seconds / 10; // shorter in tests, where idle_seconds is short
  const warn = left <= minute ? Math.ceil(left) : null;
  if (warn !== secondsLeft) useSession.setState({ secondsLeft: warn });

  if (untold && Date.now() - lastTold >= minute * 1000) {
    untold = false;
    lastTold = Date.now();
    api.stillHere().catch(() => {
      untold = true; // try again in a minute
    });
  }
}

/** Another tab changed the time. */
function onOtherTab(e: StorageEvent) {
  if (e.key !== LAST_ACTIVE) return;
  const { me, end, load } = useSession.getState();
  if (e.newValue === SIGNED_OUT_MARK) end("left");
  else if (e.oldValue === SIGNED_OUT_MARK && !me?.role) load(); // signed in over there
}
