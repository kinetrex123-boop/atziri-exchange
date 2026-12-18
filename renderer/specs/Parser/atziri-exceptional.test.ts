/**
 * Atziri : bases « exceptionnelles » (FR : adjectif après le nom, accordé)
 */
import { parseClipboard } from "@/parser";
import { beforeEach, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";

const ARC_NORMAL_FR = `Classe d'objet: Arcs
Rareté: Normal
Arc court exceptionnel
--------
Qualité: +25% (augmented)
--------
Niveau de l'objet: 82
`;

const CEINTURE_NORMAL_FR = `Classe d'objet: Ceintures
Rareté: Normal
Ceinture fine exceptionnelle
--------
Qualité: +25% (augmented)
--------
Niveau de l'objet: 82
`;

const ARC_RARE_FR = `Classe d'objet: Arcs
Rareté: Rare
Mort Fléau
Arc court exceptionnel
--------
Qualité: +25% (augmented)
--------
Niveau de l'objet: 82
--------
18% d'Augmentation des Dégâts Physiques
`;

const DIRK_RARE_FR = `Classe d'objet: Dagues
Rareté: Rare
Croc Sinistre
Poignard chargé exceptionnel
--------
Qualité: +28% (augmented)
--------
Niveau de l'objet: 82
--------
18% d'Augmentation des Dégâts Physiques
`;

const DIRK_MAGIC_FR = `Classe d'objet: Dagues
Rareté: Magique
Poignard chargé exceptionnel de la Fureur
--------
Qualité: +28% (augmented)
--------
Niveau de l'objet: 82
`;

const VERISIUM_FR = `Classe d'objet: Objets monétaires empilables
Rareté: Objet monétaire
Vérisium exceptionnel
--------
Taille de la pile: 1/20
`;

const DIRK_RARE_EN = `Item Class: Daggers
Rarity: Rare
Grim Fang
Exceptional Charged Dirk
--------
Quality: +28% (augmented)
--------
Item Level: 82
`;

const DIRK_MAGIC_EN = `Item Class: Daggers
Rarity: Magic
Exceptional Charged Dirk of the Fox
--------
Item Level: 82
`;

describe("Bases exceptionnelles EN", () => {
  beforeEach(async () => {
    setupTests({ language: "en" });
    await init("en");
  });

  it("rare identifié EN", () => {
    const item = parseClipboard(DIRK_RARE_EN)._unsafeUnwrap();
    expect(item.info.refName).toBe("Charged Dirk");
  });

  it("magique EN", () => {
    const item = parseClipboard(DIRK_MAGIC_EN)._unsafeUnwrap();
    expect(item.info.refName).toBe("Charged Dirk");
  });
});

describe("Bases exceptionnelles FR", () => {
  beforeEach(async () => {
    setupTests({ language: "fr" });
    await init("fr");
  });

  it("normal masculin", () => {
    const item = parseClipboard(ARC_NORMAL_FR)._unsafeUnwrap();
    expect(item.info.refName).toBe("Shortbow");
  });

  it("normal féminin", () => {
    const item = parseClipboard(CEINTURE_NORMAL_FR)._unsafeUnwrap();
    expect(item.info.refName).toBe("Fine Belt");
  });

  it("rare identifié", () => {
    const item = parseClipboard(ARC_RARE_FR)._unsafeUnwrap();
    expect(item.info.refName).toBe("Shortbow");
  });

  it("rare identifié Poignard chargé", () => {
    const item = parseClipboard(DIRK_RARE_FR)._unsafeUnwrap();
    expect(item.info.refName).toBe("Charged Dirk");
  });

  it("magique", () => {
    const item = parseClipboard(DIRK_MAGIC_FR)._unsafeUnwrap();
    expect(item.info.refName).toBe("Charged Dirk");
  });

  it("Vérisium exceptionnel reste tel quel", () => {
    const item = parseClipboard(VERISIUM_FR)._unsafeUnwrap();
    expect(item.info.refName).toBe("Exceptional Verisium");
  });
});
