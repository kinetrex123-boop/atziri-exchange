import { describe, it, expect, vi, beforeAll } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

let lib: typeof import("@/web/overlay/atziri-icon-library");
beforeAll(async () => {
  lib = await import("@/web/overlay/atziri-icon-library");
});

const A = "data:image/png;base64,AAAA";
const B = "data:image/png;base64,BBBB";

describe("Mes icônes (Craft > Méthodes)", () => {
  it("keeps each picture once", () => {
    let l = lib.emptyLibrary();
    l = lib.withIcon(l, A);
    l = lib.withIcon(l, A);
    l = lib.withIcon(l, B);
    expect(l.icons.map((i) => i.url)).toEqual([A, B]);
    expect(l.icons.map((i) => i.id)).toEqual([1, 2]);
    expect(lib.withIcon(l, "https://evil/x.png")).toBe(l);
  });

  it("removes one icon only", () => {
    const l = lib.withoutIcon(lib.withIcon(lib.withIcon(lib.emptyLibrary(), A), B), 1);
    expect(l.icons.map((i) => i.url)).toEqual([B]);
  });

  it("adds the icons already used, once", () => {
    const l = lib.seedLibrary(lib.emptyLibrary(), [A, undefined, A, B]);
    expect(l.icons.map((i) => i.url)).toEqual([A, B]);
    expect(l.seeded).toBe(true);
    // removed afterwards: not added back at the next start
    const after = lib.withoutIcon(l, 1);
    expect(lib.seedLibrary(after, [A])).toBe(after);
  });

  it("repairs what is read from the storage", () => {
    expect(lib.normalizeLibrary(null)).toBeNull();
    const l = lib.normalizeLibrary({ icons: [{ id: 3, url: A }, { id: 3, url: B }, { url: 5 }, { url: A }], seeded: true })!;
    expect(l.icons).toEqual([
      { id: 3, url: A },
      { id: 4, url: B },
    ]);
    expect(l.seeded).toBe(true);
  });

  it("saves the library in the storage", async () => {
    lib.rememberIcon(A);
    await Promise.resolve();
    expect(JSON.parse(store.get(lib.ICON_LIB_KEY)!).icons[0].url).toBe(A);
  });
});
