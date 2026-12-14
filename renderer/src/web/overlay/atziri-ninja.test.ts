import { describe, expect, it } from "vitest";
import { ninjaExchangeRates, ninjaIconUrl } from "./atziri-ninja";

describe("ninjaExchangeRates", () => {
  it("reads PoE2 1.0 overviews quoted in Exalted Orbs", () => {
    const r = ninjaExchangeRates({
      core: { rates: { divine: 0.02566, chaos: 0.4498 }, primary: "exalted" },
      lines: [],
    });
    expect(r.divPerPrimary).toBeCloseTo(0.02566);
    expect(r.exaltedPerDivine).toBeCloseTo(38.97, 1);
    expect(r.chaosPerDivine).toBeCloseTo(17.53, 1);
  });
  it("keeps older overviews quoted in Divine Orbs", () => {
    const r = ninjaExchangeRates({
      core: { rates: { chaos: 17.5, exalted: 39 }, primary: "divine" },
    });
    expect(r).toEqual({ divPerPrimary: 1, chaosPerDivine: 17.5, exaltedPerDivine: 39 });
  });
  it("falls back on the price lines when rates are missing", () => {
    const r = ninjaExchangeRates({
      core: { rates: {}, primary: "exalted" },
      lines: [
        { id: "divine", primaryValue: 40 },
        { id: "chaos", primaryValue: 2 },
      ],
    });
    expect(r.exaltedPerDivine).toBeCloseTo(40);
    expect(r.chaosPerDivine).toBeCloseTo(20);
  });
  it("returns nothing without any Divine rate", () => {
    expect(ninjaExchangeRates({ core: { rates: {}, primary: "exalted" } })).toEqual({});
  });
  it("accepts full and relative icon URLs", () => {
    expect(ninjaIconUrl("https://assets.poe.ninja/a.webp")).toBe("https://assets.poe.ninja/a.webp");
    expect(ninjaIconUrl("/gen/a.png")).toBe("https://web.poecdn.com/gen/a.png");
  });
});
