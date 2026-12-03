// Atziri Exchange: prices of the loots of the Farm journal (pure logic).
// A loot stays one line of text, so it can still be edited by hand in the
// loots box; its price is written at the end of the line:
//   "Divine Orb ×2  ≈ 2 div · ninja"
//   "Rare ring — Dread Loop  ≈ 1,4 div · trade (faible)"
//   "Rare ring  ≈ … #k3"   (price being looked for)
//   "Rare ring  ≈ ? div"   (no price found: type it by hand, "≈ 3 div")
export type PriceSource = string; // "ninja", "trade", "ninja min", "trade non id."

const SEP = "  ≈ ";
const VALUE = /\s*≈\s*([0-9]+(?:[.,][0-9]+)?)\s*div\b.*$/i;
const ANY_PRICE = /\s*≈\s*.*$/;

/** price in divines written at the end of a loot line, if any */
export function lootValue(line: string): number | null {
  const m = line.match(VALUE);
  if (!m) return null;
  const v = Number(m[1].replace(",", "."));
  return Number.isFinite(v) ? v : null;
}

/** the line without its price */
export function lootName(line: string): string {
  return line.replace(ANY_PRICE, "").trim();
}

export function fmtDiv(v: number): string {
  const r = v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;
  return String(r).replace(".", ",");
}

export function pendingLoot(name: string, token: string): string {
  return `${lootName(name)}${SEP}… #${token}`;
}

export function isPending(line: string, token: string): boolean {
  return line.endsWith(`… #${token}`);
}

export function pricedLoot(
  name: string,
  value: number | null,
  source?: PriceSource,
  low = false,
  fr = true,
  note = "",
  type?: LootType,
): string {
  const base = lootName(name);
  const tag = type ? ` [${type}]` : "";
  if (value == null) return `${base}${SEP}? div${note ? ` · ${note}` : ""}${tag}`;
  const src = source ? ` · ${source}${low ? (fr ? " (faible)" : " (low)") : ""}` : "";
  return `${base}${SEP}${fmtDiv(value)} div${src}${note ? ` · ${note}` : ""}${tag}`;
}

// ---- kind of loot (Farm > Stats, gains by kind) ----
export type LootType = "monnaie" | "unique" | "rare" | "fragment" | "autre";
export const LOOT_TYPES: Array<{ id: LootType | "nondetaille"; fr: string; en: string; color: string }> = [
  { id: "monnaie", fr: "Monnaies", en: "Currency", color: "#e7b86a" },
  { id: "unique", fr: "Uniques", en: "Uniques", color: "#c96f2d" },
  { id: "rare", fr: "Rares", en: "Rares", color: "#d9c34a" },
  { id: "fragment", fr: "Fragments, runes, présages", en: "Fragments, runes, omens", color: "#6aa7e7" },
  { id: "autre", fr: "Autres", en: "Other", color: "#8a8f98" },
  { id: "nondetaille", fr: "Non détaillé", en: "Not detailed", color: "#4a4f58" },
];
const TYPE_TAG = /\[(monnaie|unique|rare|fragment|autre)\]\s*$/;

/** kind written at the end of a priced loot line; untagged lines: "autre" */
export function lootType(line: string): LootType {
  const m = line.match(TYPE_TAG);
  return m ? (m[1] as LootType) : "autre";
}

/**
 * Kind of a copied item, from what the parser knows (language independent:
 * the English reference name, the rarity and the item class).
 */
export function classifyLoot(item: {
  rarity?: string;
  category?: string;
  refName?: string;
  stackable?: boolean;
}): LootType {
  if (item.rarity === "Unique") return "unique";
  if (item.rarity === "Rare") return "rare";
  const ref = item.refName ?? "";
  if (
    item.category === "MapFragment" ||
    /\b(omen|rune|soul core|essence|catalyst|splinter|fragment|talisman|idol|breachstone|simulacrum)\b/i.test(ref)
  ) {
    return "fragment";
  }
  if (item.category === "Currency" || item.stackable) return "monnaie";
  return "autre";
}

/** minimum listings for a trade price of an unidentified unique to be used */
export const UNID_MIN_LISTINGS = 4;

/**
 * Unidentified unique (only its base is known):
 * - one unique possible on that base: its poe.ninja price ("ninja");
 * - several: the trade search of unidentified uniques of that base ("trade
 *   non id."), when it found enough listings; otherwise the lowest poe.ninja
 *   price of the possible uniques, a safe estimate ("ninja min").
 * The note lists the possible uniques with their poe.ninja price.
 */
export function pickUnidPrice(
  candidates: Array<{ name: string; price: number | null }>,
  trade: { value: number; listings: number; low: boolean } | null,
  fr = true,
): { value: number | null; source?: string; low?: boolean; note: string } {
  const list = candidates
    .map((c) => `${c.name} ${c.price != null ? `${fmtDiv(c.price)} div` : "?"}`)
    .join(", ");
  const note = candidates.length > 1 ? (fr ? `non id., possibles : ${list}` : `unid., possible: ${list}`) : candidates.length ? (fr ? `non id. = ${list}` : `unid. = ${list}`) : fr ? "non id." : "unid.";
  if (candidates.length === 1 && candidates[0].price != null) {
    return { value: candidates[0].price, source: "ninja", note };
  }
  if (trade && trade.listings >= UNID_MIN_LISTINGS) {
    return { value: trade.value, source: fr ? "trade non id." : "trade unid.", low: trade.low, note };
  }
  const prices = candidates.map((c) => c.price).filter((p): p is number => p != null);
  if (prices.length) {
    return { value: Math.min(...prices), source: candidates.length > 1 ? "ninja min" : "ninja", note };
  }
  if (trade) return { value: trade.value, source: fr ? "trade non id." : "trade unid.", low: true, note };
  return { value: null, note };
}

/** sum of the priced loots, null when none has a price */
export function lootsTotal(loots: string[]): number | null {
  let sum = 0;
  let any = false;
  for (const l of loots) {
    const v = lootValue(l);
    if (v != null) {
      sum += v;
      any = true;
    }
  }
  return any ? Math.round(sum * 100) / 100 : null;
}

/**
 * Divines of a map in "Divines auto" mode: the sum of its loot prices, unless
 * the player typed the value by hand (that one is kept).
 */
export function autoMapDivines(
  current: number | null,
  manual: boolean,
  loots: string[],
): number | null {
  if (manual) return current;
  const total = lootsTotal(loots);
  return total ?? current;
}

/** amount of a currency in divines with the loaded rates (null: rate missing) */
export function toDivines(
  amount: number,
  currency: string,
  rates: { chaos?: number; exalted?: number },
): number | null {
  if (currency === "div" || currency === "divine") return amount;
  if (currency === "exalted") return rates.exalted ? amount / rates.exalted : null;
  if (currency === "chaos") return rates.chaos ? amount / rates.chaos : null;
  return null;
}
