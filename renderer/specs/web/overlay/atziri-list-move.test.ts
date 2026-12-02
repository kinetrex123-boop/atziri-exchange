import { describe, it, expect } from "vitest";
import { moveById } from "@/web/overlay/atziri-list-move";

const L = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
const ids = (l: Array<{ id: number }>) => l.map((x) => x.id);

describe("moveById (liens trade des méthodes)", () => {
  it("moves a link forward and backward", () => {
    expect(ids(moveById(L, 1, 3))).toEqual([2, 3, 1, 4]);
    expect(ids(moveById(L, 4, 1))).toEqual([4, 1, 2, 3]);
  });
  it("keeps the list when nothing moves", () => {
    expect(moveById(L, 2, 2)).toBe(L);
    expect(moveById(L, 9, 1)).toBe(L);
    expect(ids(L)).toEqual([1, 2, 3, 4]);
  });
});
