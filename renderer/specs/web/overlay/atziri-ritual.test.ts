import { describe, it, expect } from "vitest";
import {
  ocrInt,
  pickCost,
  pickTooltipCost,
  pickTribute,
  bestBasket,
  advice,
  per1k,
  sortEntries,
  sortByPrice,
  type RitualEntry,
} from "@/web/overlay/atziri-ritual-calc";

const L = (t: string, x: number, y: number, w = 40, h = 16) => ({ t, x, y, w, h });
const E = (id: string, value: number | null, cost: number | null): RitualEntry => ({
  id,
  label: id,
  value,
  cost,
  pending: false,
  at: 0,
});

describe("ritual OCR", () => {
  it("reads tribute numbers", () => {
    expect(ocrInt("480")).toBe(480);
    expect(ocrInt("3 900")).toBe(3900);
    expect(ocrInt("3,900")).toBe(3900);
    expect(ocrInt("l2O")).toBe(120);
    expect(ocrInt("Chaos Orb")).toBeNull();
    expect(ocrInt("3x")).toBeNull();
  });
  it("picks the number under the hovered icon", () => {
    const lines = [L("480", 480, 560), L("310", 580, 560), L("1 200", 480, 760), L("Omen of Light", 520, 400, 120)];
    expect(pickCost(lines, { x: 500, y: 510 }, 1080)).toBe(480);
    expect(pickCost(lines, { x: 600, y: 520 }, 1080)).toBe(310);
    expect(pickCost(lines, { x: 1500, y: 520 }, 1080)).toBeNull();
  });
  it("sorts by market price", () => {
    const list = [E("a", 1, null), E("b", null, null), E("c", 4, null), E("d", 1.7, null)];
    expect(sortByPrice(list).map((e) => e.id)).toEqual(["c", "d", "a", "b"]);
  });

  it("reads the cost in the tooltip", () => {
    expect(pickTooltipCost([L("Tribut : 3 039", 0, 0), L("Coût :", 0, 0), L("1 710x Tribut", 0, 0)])).toBe(1710);
    expect(pickTooltipCost([L("Cost:", 0, 0), L("1,710x", 0, 0)])).toBe(1710);
    expect(pickTooltipCost([L("Cost:", 0, 0), L("480x @ Tribute", 0, 0)])).toBe(480);
    expect(pickTooltipCost([L("3x Chaos Orb", 0, 0)])).toBeNull();
  });

  it("reads the tribute left", () => {
    expect(pickTribute([L("Favours", 0, 0), L("Tribute: 2,340", 0, 0)])).toBe(2340);
    expect(pickTribute([L("Tribut 2 340", 0, 0)])).toBe(2340);
    expect(pickTribute([L("Defer", 0, 0)])).toBeNull();
  });
});

describe("ritual advice", () => {
  const list = [E("omen", 2.1, 480), E("jew", 1.6, 720), E("uniq", 6, 3900), E("chaos", 0.05, 310), E("x", null, 890)];
  it("best basket within tribute", () => {
    expect(bestBasket(list, 2340).sort()).toEqual(["chaos", "jew", "omen"]);
    expect(bestBasket(list, 500)).toEqual(["omen"]);
    expect(bestBasket(list, null)).toEqual([]);
  });
  it("buy / defer / meh", () => {
    const b = bestBasket(list, 1200);
    expect(advice(list[0], b, 1200)).toBe("buy");
    expect(advice(list[2], b, 1200)).toBe("defer");
    expect(advice(list[3], b, 1200)).toBe("meh");
    expect(advice(list[4], b, 1200)).toBe("unknown");
    expect(advice(list[0], [], null)).toBe("buy");
  });
  it("sorts by divines per 1k tribute", () => {
    expect(per1k(list[0])).toBeCloseTo(4.375);
    expect(sortEntries(list).map((e) => e.id)).toEqual(["omen", "jew", "uniq", "chaos", "x"]);
  });
});
