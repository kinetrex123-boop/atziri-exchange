import { describe, it, expect, beforeAll, vi } from "vitest";
import { isMapArea, prettyZone } from "@/web/overlay/atziri-farm-zones";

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

// areas read in the player's Client.txt (Generating level N area "…")
const REAL: Array<[string, number, boolean]> = [
  ["MapRockpools", 79, true],
  ["MapUberBoss_Delirium", 82, true],
  ["MapUberBoss_FallenStar", 82, true],
  ["BreachDomain_01", 82, true], // the Breach map: was missed
  ["Abyss_Pinnacle", 82, true], // was missed
  ["HideoutMaze", 65, false],
  ["HideoutVerdant", 65, false],
  ["ChayulaLeague", 65, false], // Breach hub, between hideout and domain
  ["Abyss_Hub", 22, false],
  ["G2_town", 32, false],
  ["G2_9_2", 30, false], // campaign
  // PoE2 1.0, guessed ids (to check in Client.txt after launch)
  ["ConquerorsCastle_03", 80, true],
  ["SiegeCastleTreasury", 80, true],
  ["ConquerorsStronghold", 65, false],
  ["Stronghold_Faction2", 70, false],
];

describe("Chrono auto : zones de map", () => {
  it.each(REAL)("%s (niveau %i) → map : %s", (zone, level, map) => {
    expect(isMapArea(zone, level)).toBe(map);
  });

  it("counts any other endgame area of level 66+, never a hideout or a hub", () => {
    expect(isMapArea("SomeNewLeagueArena", 80)).toBe(true);
    expect(isMapArea("HideoutNew", 80)).toBe(false);
    expect(isMapArea("Ritual_Hub", 80)).toBe(false);
    expect(isMapArea("MapGrove", 65)).toBe(true); // tier 1 waystone
  });

  it("gives readable names", () => {
    expect(prettyZone("BreachDomain_01")).toBe("Breach Domain");
    expect(prettyZone("Abyss_Pinnacle")).toBe("Abyss Pinnacle");
    expect(prettyZone("MapUberBoss_Delirium")).toBe("Uber Boss Delirium");
    expect(prettyZone("MapRockpools")).toBe("Rockpools");
  });

  it("times a Breach run: hub and hideout stop it, the domain counts", () => {
    const sess = farm.newSession("t", 2);
    farm.farm.value = { ...farm.farm.value, sessions: [sess], currentId: sess.id, autoTimer: true };
    const at = (ms: number) => vi.setSystemTime(new Date(2026, 11, 1, 21, 0, 0, ms));
    const zone = (z: string, lvl: number) =>
      farm.handleFarmLogEvent({ type: "load-zone", zone: z, areaLevel: lvl, seed: 1 } as never);
    vi.useFakeTimers();
    at(0);
    zone("HideoutMaze", 65);
    at(10_000);
    zone("ChayulaLeague", 65); // hub: not counted
    at(30_000);
    zone("BreachDomain_01", 82); // 3 min 30 s inside the domain
    at(240_000);
    zone("ChayulaLeague", 65);
    at(250_000);
    zone("HideoutMaze", 65);
    vi.useRealTimers();
    const m = farm.farm.value.sessions[0].maps[0];
    expect(m.timeMs).toBe(210_000);
    expect(m.enteredAt).toBeNull();
    expect(m.name).toBe("Breach Domain");
  });
});
