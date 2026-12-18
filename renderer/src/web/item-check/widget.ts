import type { Widget } from "../overlay/widgets.js";
import type { MapCheckConfig } from "../map-check/common.js";

export interface ItemCheckWidget extends Widget {
  hotkey: string | null;
  wikiKey: string | null;
  poedbKey: string | null;
  // Atziri Exchange: adds the hovered item to the Farm tab (current map)
  atziriFarmKey?: string | null;
  // Atziri Exchange: "Run suivante" of the Farm tab (current map done)
  atziriFarmNextKey?: string | null;
  // Atziri Exchange: compares the hovered item with the Path of Building build
  atziriPobKey?: string | null;
  // Atziri Exchange: pauses / resumes the click counter of the "Suivi craft" tab
  atziriCraftPauseKey?: string | null;
  // Atziri Exchange: reads the rune rewards on screen and shows their prices
  atziriRuneKey?: string | null;
  // Atziri Exchange: reads the 3 Well of Souls choices and shows their tiers
  atziriWellKey?: string | null;
  // Atziri Exchange: adds the hovered Ritual reward (price + tribute cost)
  atziriRitualKey?: string | null;
  craftOfExileKey: string | null;
  stashSearchKey: string | null;
  samePricedKey: string | null;
  samePricedType: "price" | "both";
  maps: MapCheckConfig;
}
