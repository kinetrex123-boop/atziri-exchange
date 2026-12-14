/**
 * Atziri : bases PoE2 1.0 reconnues (données EE2 0.16.5)
 */
import { parseClipboard } from "@/parser";
import { beforeEach, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";

const DAGUE_FR = `Classe d'objet: Dagues
Rareté: Rare
Entaille cataclysmique
Poignard chargé
--------
Dégâts Physiques: 22-79 (augmented)
Dégâts de foudre: 3-21 (lightning)
Chances de Touche critique: 15.00%
Attaques par seconde: 1.70
--------
Prérequis : Niveau 58, 66 Dex, 47 Int
--------
Niveau de l'objet: 60
--------
Ajoute 10 à 18 Dégâts Physiques
18% d'Augmentation des Dégâts Physiques
+17 au Score de Précision
Octroie 2 de Vie par Ennemi Touché
+1 au Niveau de toutes les Aptitudes de Mêlée
`;

describe("Bases 1.0", () => {
  beforeEach(async () => {
    setupTests({ language: "fr" });
    await init("fr");
  });

  it("reconnaît Poignard chargé (Charged Dirk)", () => {
    const res = parseClipboard(DAGUE_FR);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.info.refName).toBe("Charged Dirk");
    expect(item.category).toBe("Dagger");
  });
});
