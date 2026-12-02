import { describe, it, expect, vi, beforeAll } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

let exact: typeof import("@/web/price-check/filters/atziri-exact");
beforeAll(async () => {
  store.set("atziri-exact-values", "1");
  exact = await import("@/web/price-check/filters/atziri-exact");
});

const f = (value: number, min: number | "" | undefined, max: number | "" | undefined) => ({
  roll: { value, min, max },
});

describe("Valeur exacte (Ctrl + D)", () => {
  it("starts on when it was left on", () => {
    expect(exact.exactValues.value).toBe(true);
  });

  it("sets every value to the exact roll, on the searched side", () => {
    const stats: Array<{ roll?: { value: number; min: number | "" | undefined; max: number | "" | undefined } }> = [
      f(50, 45, undefined),
      f(-10, undefined, -8),
      f(20, "", ""),
      {},
    ];
    const saved = new WeakMap();
    exact.applyExact(stats, saved);
    expect(stats.map((s) => s.roll && [s.roll.min, s.roll.max])).toEqual([
      [50, undefined],
      [undefined, -10],
      [20, ""],
      undefined,
    ]);
    // applied twice (new item, then the preset watcher): margins kept
    exact.applyExact(stats, saved);
    exact.restoreMargins(stats, saved);
    expect(stats.map((s) => s.roll && [s.roll.min, s.roll.max])).toEqual([
      [45, undefined],
      [undefined, -8],
      ["", ""],
      undefined,
    ]);
  });

  it("remembers the choice for the next Ctrl + D", async () => {
    exact.exactValues.value = false;
    await Promise.resolve();
    expect(store.get("atziri-exact-values")).toBe("0");
    exact.exactValues.value = true;
    await Promise.resolve();
    expect(store.get("atziri-exact-values")).toBe("1");
  });
});
