/**
 * Atziri : Waystones PoE2 1.0 (ligne "Monster Level" en tête, client FR)
 */
import { parseClipboard } from "@/parser";
import { beforeEach, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";

const WAYSTONE_FR = `Classe d'objet: Pierres de téléportation
Rareté: Rare
Death Trajectory
Waystone (Tier 15)
--------
Monster Level: 79
Résurrections disponibles: 0
Rareté des objets: +13%
Taille des groupes: +7%
Rareté des monstres: +42%
Efficacité des monstres: +28%
Chances de trouver des Pierres de téléportation: +90%
--------
Niveau de l'objet: 79
--------
La Zone a des surfaces de Sol embrasé
24% Davantage de Vie des Monstres
--------
Peut être utilisée dans un Dispositif cartographique, vous permettant d'entrer dans une Carte. Les Pierres de téléportation ne peuvent être utilisées qu'une seule fois.
`;

describe("Waystone 1.0", () => {
  beforeEach(async () => {
    setupTests({ language: "fr" });
    await init("fr");
  });

  it("lit palier et propriétés malgré 'Monster Level' en tête", () => {
    const res = parseClipboard(WAYSTONE_FR);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.category).toBe("Map");
    expect(item.mapTier).toBe(15);
    expect(item.areaLevel).toBe(79);
    expect(item.mapRevives).toBe(0);
    expect(item.mapItemRarity).toBe(13);
    expect(item.mapPackSize).toBe(7);
    expect(item.mapMonsterRarity).toBe(42);
    expect(item.mapEffectiveness).toBe(28);
    expect(item.mapDropChance).toBe(90);
  });
});
