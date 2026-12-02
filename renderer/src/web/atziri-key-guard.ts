// Atziri Exchange: the overlay hotkey (Shift + Space) must not press the
// button that kept the keyboard focus. Without this, Shift + Space in the game
// opened the overlay and its Space also "clicked" the last button clicked in
// the page, for example Pause / Démarrer or the Chrono auto switch of the Farm
// journal: the timer was paused by the hotkey.

/** a control that Space activates (not a text field, where Space is typed) */
export function isSpaceActivated(tag: string, type?: string, editable = false): boolean {
  if (editable) return false;
  const t = tag.toUpperCase();
  if (t === "BUTTON" || t === "SUMMARY" || t === "SELECT") return true;
  if (t === "INPUT") return ["checkbox", "radio", "button", "submit", "reset", "file", "range", "color"].includes((type ?? "").toLowerCase());
  return false;
}

/** Space with Shift, or just after the window got the focus back: not a click */
export function shouldBlockSpace(
  key: { code: string; shiftKey: boolean },
  target: { tag: string; type?: string; editable?: boolean },
  now: number,
  focusedAt: number,
): boolean {
  if (key.code !== "Space") return false;
  if (!isSpaceActivated(target.tag, target.type, target.editable)) return false;
  return key.shiftKey || now - focusedAt < 700;
}

export function installKeyGuard() {
  if (typeof window === "undefined") return;
  let focusedAt = 0;
  window.addEventListener("focus", () => {
    focusedAt = Date.now();
    // nothing keeps the focus from the last visit to the page
    const el = document.activeElement as HTMLElement | null;
    if (el && isSpaceActivated(el.tagName, (el as HTMLInputElement).type, el.isContentEditable)) el.blur();
  });
  const guard = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (!el?.tagName) return;
    if (shouldBlockSpace(e, { tag: el.tagName, type: (el as HTMLInputElement).type, editable: el.isContentEditable }, Date.now(), focusedAt)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  window.addEventListener("keydown", guard, true);
  window.addEventListener("keyup", guard, true);
  window.addEventListener("keypress", guard, true);
}
