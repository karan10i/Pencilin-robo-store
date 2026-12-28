// When someone last did something, in any tab of this browser. All tabs read the same number, so using
// one tab keeps the others signed in. It is only a time, nothing about the person.
export const LAST_ACTIVE = "last-active";

/** What the number is after signing out. The other tabs see it change, and sign out too. */
export const SIGNED_OUT_MARK = "0";

export const markActive = () => localStorage.setItem(LAST_ACTIVE, String(Date.now()));
export const markSignedOut = () => localStorage.setItem(LAST_ACTIVE, SIGNED_OUT_MARK);

export function secondsIdle(): number {
  const time = Number(localStorage.getItem(LAST_ACTIVE));
  if (!time) markActive(); // nothing noted yet: start counting now
  return time ? (Date.now() - time) / 1000 : 0;
}
