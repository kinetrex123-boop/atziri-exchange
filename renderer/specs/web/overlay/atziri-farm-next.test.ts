import { describe, it, expect, beforeAll, vi } from "vitest";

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

describe("Run suivante (Farm)", () => {
  it("counts an empty Divines box as 0 and keeps a typed value", () => {
    const sess = farm.newSession("t", 2);
    sess.invested = 4;
    farm.farm.value = { ...farm.farm.value, sessions: [sess], currentId: sess.id };

    farm.nextRun(); // map 1 left empty
    let s = farm.farm.value.sessions[0];
    expect(s.maps[0].divines).toBe(0);
    expect(s.currentMapId).toBe(s.maps[1].id);

    farm.update((st) => {
      st.sessions[0].maps[1].divines = 3;
    });
    farm.nextRun(); // map 2 typed: kept, a 3rd line is created
    s = farm.farm.value.sessions[0];
    expect(s.maps[1].divines).toBe(3);
    expect(s.maps).toHaveLength(3);
    expect(s.maps[2].divines).toBeNull();

    // 3 gained, 4 invested: the 0 changes nothing to the profit
    const t = farm.totals(s, 0);
    expect(t.profit).toBe(-1);
  });
});
