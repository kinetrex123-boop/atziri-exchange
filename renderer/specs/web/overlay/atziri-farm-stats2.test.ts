import { describe, it, expect, beforeAll, vi } from "vitest";
import * as L from "@/web/overlay/atziri-farm-loot";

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
type Run = { div: number | null; min: number; loots?: string[]; first?: number; last?: number; name?: string };
function session(title: string, invested: number, runs: Run[]) {
  const s = farm.newSession(title, 1);
  s.maps = runs.map((r, i) => ({
    id: i + 1,
    name: r.name ?? `M${i + 1}`,
    nameAuto: false,
    divines: r.div,
    loots: r.loots ?? [],
    timeMs: r.min * MIN,
    enteredAt: null,
    firstAt: r.first,
    lastAt: r.last,
  }));
  s.invested = invested;
  return s;
}

describe("Farm > Stats : seuil, loots, répartition, temps réel, podium", () => {
  it("break-even: invested / runs played, against the real average", () => {
    const s = session("a", 32, [{ div: 1, min: 2 }, { div: 3, min: 2 }, { div: null, min: 0 }, { div: 0, min: 2 }, { div: 4, min: 2 }]);
    const b = stats.breakEven(s);
    expect(b).toEqual({ runs: 4, needed: 8, average: 2, gap: -6 });
    expect(stats.breakEven(session("vide", 5, [{ div: null, min: 0 }])).needed).toBeNull();
  });

  it("classifies loots and tags the line", () => {
    expect(L.classifyLoot({ rarity: "Unique" })).toBe("unique");
    expect(L.classifyLoot({ rarity: "Rare" })).toBe("rare");
    expect(L.classifyLoot({ refName: "Omen of Light", stackable: true })).toBe("fragment");
    expect(L.classifyLoot({ refName: "Greater Rune of Leadership", stackable: true })).toBe("fragment");
    expect(L.classifyLoot({ refName: "Divine Orb", category: "Currency", stackable: true })).toBe("monnaie");
    expect(L.classifyLoot({ refName: "Something" })).toBe("autre");
    const line = L.pricedLoot("Divine Orb", 1, "ninja", false, true, "", "monnaie");
    expect(line).toBe("Divine Orb  ≈ 1 div · ninja [monnaie]");
    expect(L.lootType(line)).toBe("monnaie");
    expect(L.lootValue(line)).toBe(1);
    expect(L.lootType("Ceinture ≈ 3 div")).toBe("autre");
  });

  it("lists the best loots with their journal line", () => {
    const s = session("a", 0, [
      { div: 1, min: 2, loots: [L.pricedLoot("Divine Orb", 1, "ninja", false, true, "", "monnaie")] },
      { div: 12, min: 2, name: "Breach", loots: [L.pricedLoot("Anneau", 12, "trade", true, true, "", "rare"), "Ceinture"] },
    ]);
    const top = stats.topLoots(s, 5);
    expect(top.map((t) => [t.name, t.value, t.line, t.mapName, t.source])).toEqual([
      ["Anneau", 12, 2, "Breach", "trade (faible)"],
      ["Divine Orb", 1, 1, "M1", "ninja"],
    ]);
  });

  it("splits the gains by kind, typed divines beyond the loots as not detailed", () => {
    const s = session("a", 0, [
      { div: 2, min: 2, loots: [L.pricedLoot("Divine Orb", 1, "ninja", false, true, "", "monnaie")] },
      { div: 1, min: 2, loots: ["Ceinture ≈ 1 div"] },
    ]);
    const parts = stats.gainsByType(s);
    expect(parts.map((p) => [p.id, p.value])).toEqual([
      ["monnaie", 1],
      ["autre", 1],
      ["nondetaille", 1],
    ]);
    expect(parts.reduce((a, p) => a + p.share, 0)).toBeCloseTo(1);
  });

  it("real time: hideout between runs counts, long stops are pauses", () => {
    const t0 = 1_000_000;
    // run 1: 0 → 10 min (8 min in map), 2 min of hideout, run 2: 12 → 20 min,
    // then a 40 min break, run 3: 60 → 70 min
    const s = session("a", 0, [
      { div: 3, min: 8, first: t0, last: t0 + 10 * MIN },
      { div: 2, min: 8, first: t0 + 12 * MIN, last: t0 + 20 * MIN },
      { div: 1, min: 10, first: t0 + 60 * MIN, last: t0 + 70 * MIN },
    ]);
    const r = stats.realTime(s, t0 + 80 * MIN, 10);
    expect(r.wallMs).toBe(30 * MIN); // 10 + 2 + 8 + 10, the 40 min break left out
    expect(r.mapMs).toBe(26 * MIN);
    expect(r.outsideShare).toBeCloseTo(4 / 30);
    expect(r.perHour).toBeCloseTo(6 / 0.5);
    expect(r.partial).toBe(false);
    // older runs without times
    const old = session("old", 0, [{ div: 1, min: 5 }]);
    expect(stats.realTime(old, 0).perHour).toBeNull();
    expect(stats.realTime(old, 0).runs).toBe(0);
  });

  it("podium: best real div/h, sessions under 30 min of maps left out", () => {
    const t0 = 1_000_000;
    const a = session("a", 0, [{ div: 10, min: 60, first: t0, last: t0 + 60 * MIN }]); // 10 div/h
    const b = session("b", 0, [{ div: 30, min: 60 }]); // 30 div/h in maps, no times
    const c = session("court", 300, [{ div: 1, min: 10 }]); // -1 794 div/h on 10 min
    const d = session("d", 0, [{ div: 5, min: 60, first: t0, last: t0 + 60 * MIN }]);
    const e = session("e", 0, [{ div: 1, min: 60, first: t0, last: t0 + 60 * MIN }]);
    const rows = stats.sessionRows([a, b, c, d, e], t0 + 120 * MIN);
    const top = stats.topSessions(rows);
    expect(top.map((r) => r.title)).toEqual(["b", "a", "d"]);
    expect(top[0].realPerHour).toBeNull(); // in-map div/h used
    expect(stats.topSessions(stats.sessionRows([c], 0))).toEqual([]);
  });
});
