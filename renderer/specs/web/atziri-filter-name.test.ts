import { describe, it, expect } from "vitest";
import { freeFilterName } from "../../../main/src/atziri-filter-name";

describe("Onglet Filtre : nom du .filter enregistré", () => {
  it("keeps the name when it is free", () => {
    expect(freeFilterName("Atziri.filter", () => false)).toBe("Atziri.filter");
  });
  it("never overwrites an existing filter", () => {
    const taken = new Set(["Atziri.filter", "Atziri (1).filter"]);
    expect(freeFilterName("Atziri.filter", (n) => taken.has(n))).toBe("Atziri (2).filter");
  });
  it("removes characters Windows refuses", () => {
    expect(freeFilterName('a/b:c?.filter', () => false)).toBe("a_b_c_.filter");
  });
});
