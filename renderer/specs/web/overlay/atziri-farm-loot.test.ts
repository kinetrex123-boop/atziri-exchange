import { describe, it, expect, beforeAll, vi } from "vitest";
import * as L from "@/web/overlay/atziri-farm-loot";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

let farm: typeof import("@/web/overlay/atziri-farm");
beforeAll(async () => {
  farm = await import("@/web/overlay/atziri-farm");
});

describe("Prix des loots (Farm, Divines auto)", () => {
  it("writes and reads a price on a loot line", () => {
    const l = L.pricedLoot("Divine Orb ×2", 2, "ninja");
    expect(l).toBe("Divine Orb ×2  ≈ 2 div · ninja");
    expect(L.lootValue(l)).toBe(2);
    expect(L.lootName(l)).toBe("Divine Orb ×2");
    expect(L.pricedLoot("Bague rare", 1.456, "trade", true)).toBe("Bague rare  ≈ 1,46 div · trade (faible)");
    expect(L.lootValue("Bague rare  ≈ 1,46 div · trade (faible)")).toBe(1.46);
    expect(L.pricedLoot("Bague rare", null)).toBe("Bague rare  ≈ ? div");
    expect(L.lootValue("Bague rare  ≈ ? div")).toBeNull();
    // typed by hand in the loots box
    expect(L.lootValue("Ceinture ≈ 3 div")).toBe(3);
    expect(L.lootValue("Ceinture")).toBeNull();
  });

  it("marks a loot waiting for its price", () => {
    const p = L.pendingLoot("Omen", "ab1");
    expect(L.isPending(p, "ab1")).toBe(true);
    expect(L.isPending(p, "zz")).toBe(false);
    expect(L.lootValue(p)).toBeNull();
  });

  it("sums the priced loots; a value typed by hand wins", () => {
    const loots = ["A  ≈ 1,5 div · ninja", "B  ≈ ? div", "C  ≈ 0,25 div · trade", "D"];
    expect(L.lootsTotal(loots)).toBe(1.75);
    expect(L.lootsTotal(["D"])).toBeNull();
    expect(L.autoMapDivines(null, false, loots)).toBe(1.75);
    expect(L.autoMapDivines(4, true, loots)).toBe(4);
    expect(L.autoMapDivines(null, false, ["D"])).toBeNull();
  });

  it("converts to divines with the loaded rates", () => {
    expect(L.toDivines(2, "divine", {})).toBe(2);
    expect(L.toDivines(50, "exalted", { exalted: 100 })).toBe(0.5);
    expect(L.toDivines(30, "chaos", { chaos: 60 })).toBe(0.5);
    expect(L.toDivines(30, "chaos", {})).toBeNull();
  });

  it("keeps the map divines on the loot sum, until typed by hand", () => {
    const sess = farm.newSession("t", 2);
    farm.farm.value = { ...farm.farm.value, sessions: [sess], currentId: sess.id, autoDivines: false };
    farm.setAutoDivines(true);
    const mapId = farm.addLoot(L.pendingLoot("Divine Orb", "t1"));
    let m = farm.farm.value.sessions[0].maps[0];
    expect(m.divines).toBeNull(); // price not there yet
    farm.setLootPrice(mapId, "t1", L.pricedLoot("Divine Orb", 1, "ninja"));
    farm.addLoot(L.pricedLoot("Rune", 0.5, "ninja"));
    m = farm.farm.value.sessions[0].maps[0];
    expect(m.divines).toBe(1.5);
    // typed by hand: kept when another loot comes
    farm.setMapDivines(mapId, 4);
    farm.addLoot(L.pricedLoot("Omen", 2, "ninja"));
    expect(farm.farm.value.sessions[0].maps[0].divines).toBe(4);
    // back to auto
    farm.resetAutoDivines(mapId);
    expect(farm.farm.value.sessions[0].maps[0].divines).toBe(3.5);
    // a loot edited by hand in the box is counted too
    farm.setMapLoots(mapId, "Divine Orb ≈ 1 div\nRune ≈ 0,5 div");
    expect(farm.farm.value.sessions[0].maps[0].divines).toBe(1.5);
    expect(farm.totals(farm.farm.value.sessions[0], 0).gained).toBe(1.5);
  });

  it("does nothing more when Divines auto is off", () => {
    farm.setAutoDivines(false);
    const sess = farm.farm.value.sessions[0];
    const id = farm.addLoot(L.pricedLoot("Omen", 9, "ninja"));
    expect(farm.farm.value.sessions[0].maps.find((x) => x.id === id)!.divines).toBe(
      sess.maps.find((x) => x.id === id)!.divines,
    );
  });
  it("prices an unidentified unique from its base", () => {
    const one = L.pickUnidPrice([{ name: "Headhunter", price: 30 }], null);
    expect(one).toMatchObject({ value: 30, source: "ninja" });
    const cands = [
      { name: "A", price: 12 },
      { name: "B", price: 0.5 },
      { name: "C", price: null },
    ];
    // enough unidentified listings: the trade median
    const t = L.pickUnidPrice(cands, { value: 3, listings: 8, low: false });
    expect(t).toMatchObject({ value: 3, source: "trade non id.", low: false });
    expect(t.note).toContain("A 12 div");
    expect(t.note).toContain("C ?");
    // too few listings (or none): the lowest poe.ninja price, safe side
    expect(L.pickUnidPrice(cands, { value: 40, listings: 2, low: true })).toMatchObject({ value: 0.5, source: "ninja min" });
    expect(L.pickUnidPrice(cands, null)).toMatchObject({ value: 0.5, source: "ninja min" });
    // nothing on poe.ninja: the trade price even if thin, else nothing
    const none = [{ name: "X", price: null }, { name: "Y", price: null }];
    expect(L.pickUnidPrice(none, { value: 2, listings: 1, low: false })).toMatchObject({ value: 2, low: true });
    expect(L.pickUnidPrice(none, null).value).toBeNull();
    expect(L.pricedLoot("Bague non id.", 0.5, "ninja min", false, true, "non id.")).toBe("Bague non id.  ≈ 0,5 div · ninja min · non id.");
  });
});
