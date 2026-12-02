import { describe, it, expect, beforeAll, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

let farm: typeof import("@/web/overlay/atziri-farm");
let stats: typeof import("@/web/overlay/atziri-farm-stats");
beforeAll(async () => {
  farm = await import("@/web/overlay/atziri-farm");
  stats = await import("@/web/overlay/atziri-farm-stats");
});

const MIN = 60000;

function session(title: string, invested: number, runs: Array<[number | null, number]>) {
  const s = farm.newSession(title, 1);
  s.maps = [];
  s.invested = invested;
  for (const [div, min] of runs) {
    s.maps.push({ id: Math.random(), name: `M${s.maps.length + 1}`, nameAuto: false, divines: div, loots: [], timeMs: min * MIN, enteredAt: null });
  }
  return s;
}

describe("Farm > Stats", () => {
  it("builds the profit curve, leaving out the waiting lines", () => {
    // 3 runs played (the waiting line is left out), 6 invested: 2 per run
    const s = session("a", 6, [[5, 30], [0, 15], [3, 15], [null, 0]]);
    const c = stats.sessionCurve(s, 0);
    expect(c.map((p) => p.run)).toEqual([1, 2, 3]);
    expect(c.map((p) => p.profit)).toEqual([3, -2, 1]);
    expect(c.map((p) => p.cumulative)).toEqual([3, 1, 2]);
    expect(c[0].perHour).toBe(6); // +3 in 30 min
    expect(c[2].perHour).toBe(2); // +2 in 1 h
    // the end of the curve is the profit of the session
    expect(c[2].cumulative).toBe(stats.sessionRows([s], 0)[0].profit);
  });

  it("compares the sessions and sorts them", () => {
    const a = session("a", 8, [[5, 30], [0, 15], [3, 15], [null, 0]]);
    const b = session("b", 0, [[10, 60]]);
    const e = session("vide", 0, [[null, 0]]);
    const rows = stats.sessionRows([a, b, e], 0);
    expect(rows[0]).toMatchObject({ maps: 3, timeMs: 60 * MIN, avgMapMs: 20 * MIN, invested: 8, gained: 8, profit: 0 });
    expect(rows[1]).toMatchObject({ maps: 1, gained: 10, profit: 10, perHour: 10, profitPerMap: 10 });
    expect(rows[2]).toMatchObject({ maps: 0, avgMapMs: null, perHour: null });
    expect(stats.sortRows(rows, "perHour", true).map((r) => r.title)).toEqual(["b", "a", "vide"]);
    expect(stats.sortRows(rows, "perHour", false).map((r) => r.title)).toEqual(["a", "b", "vide"]);
    expect(stats.sortRows(rows, "title", false).map((r) => r.title)).toEqual(["a", "b", "vide"]);
  });

  it("lays out the curve in its box", () => {
    const pts = stats.sessionCurve(session("a", 0, [[1, 10], [-0, 10], [2, 10]]), 0);
    const l = stats.curveLayout(pts, 200, 100, 10);
    expect(l.dots).toHaveLength(3);
    expect(l.dots[0].x).toBe(10);
    expect(l.dots[2].x).toBe(190);
    expect(l.path.startsWith("M")).toBe(true);
    expect(stats.curveLayout([], 200, 100).path).toBe("");
  });
});
