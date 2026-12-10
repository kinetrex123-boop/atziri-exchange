// Atziri Exchange: which game areas are maps for the automatic timer of the
// Farm journal, from the "Generating level N area "…"" lines of the game log.
// Seen in the log: "MapRockpools" (atlas map), "MapUberBoss_Delirium" (boss
// map), "BreachDomain_01" (Breach map, opened from the "ChayulaLeague" hub),
// "Abyss_Pinnacle" (Abyss boss) and the hubs / hideouts / towns that stop it:
// "HideoutMaze", "ChayulaLeague" (level 65), "Abyss_Hub" (level 22), "G2_town".

// PoE2 1.0 (Conquerors of Wraeclast, ids not seen yet, guessed from the
// league): the player's stronghold / war camp is a hub (never a map), the
// castles to siege and their treasury rooms are maps.
/** areas that never count, whatever their level */
const NOT_MAP =
  /hideout|town|_hub$|^hub|league$|^login|charactersel|stronghold|warcamp|barracks/i;
/** endgame areas whose name says so even without the "Map" prefix */
const ENDGAME = /^map|domain|pinnacle|uberboss|citadel|castle|siege|treasury/i;

/**
 * True for an endgame map: an atlas map ("Map…"), a mechanic or boss map
 * (Breach domain, pinnacle, citadel…), or any other area of level 66 or more
 * that is not a hideout, a town or a hub (waystones start at level 65, which
 * is also the level of the hideouts and of the Breach hub).
 */
export function isMapArea(zone: string, areaLevel?: number): boolean {
  if (!zone || NOT_MAP.test(zone)) return false;
  if (ENDGAME.test(zone)) return true;
  return (areaLevel ?? 0) >= 66;
}

/** readable name of an area id: "BreachDomain_01" -> "Breach Domain" */
export function prettyZone(zone: string): string {
  const z = zone
    .replace(/^map_?/i, "")
    .replace(/_\d+$/, "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  return z.charAt(0).toUpperCase() + z.slice(1);
}
