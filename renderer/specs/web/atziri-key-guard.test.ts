import { describe, it, expect } from "vitest";
import { shouldBlockSpace, isSpaceActivated } from "@/web/atziri-key-guard";

const shiftSpace = { code: "Space", shiftKey: true };
const space = { code: "Space", shiftKey: false };

describe("Shift + Espace ne clique pas le bouton qui a le focus", () => {
  it("blocks Shift + Space on buttons (Pause / Démarrer, Chrono auto)", () => {
    expect(shouldBlockSpace(shiftSpace, { tag: "BUTTON" }, 10_000, 0)).toBe(true);
    expect(shouldBlockSpace(shiftSpace, { tag: "INPUT", type: "checkbox" }, 10_000, 0)).toBe(true);
  });

  it("blocks Space just after the window got the focus back", () => {
    expect(shouldBlockSpace(space, { tag: "BUTTON" }, 1_200, 1_000)).toBe(true);
    expect(shouldBlockSpace(space, { tag: "BUTTON" }, 5_000, 1_000)).toBe(false);
  });

  it("never blocks typing a space in a text field", () => {
    expect(shouldBlockSpace(shiftSpace, { tag: "INPUT", type: "text" }, 10_000, 0)).toBe(false);
    expect(shouldBlockSpace(shiftSpace, { tag: "TEXTAREA" }, 10_000, 0)).toBe(false);
    expect(shouldBlockSpace(shiftSpace, { tag: "DIV", editable: true }, 10_000, 0)).toBe(false);
    expect(isSpaceActivated("button", undefined, true)).toBe(false);
  });

  it("ignores other keys", () => {
    expect(shouldBlockSpace({ code: "Enter", shiftKey: true }, { tag: "BUTTON" }, 10_000, 0)).toBe(false);
  });
});
