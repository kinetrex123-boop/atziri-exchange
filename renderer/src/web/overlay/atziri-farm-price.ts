// Atziri Exchange: price of a loot added with Ctrl + T in "Divines auto" mode,
// found the way Ctrl + D does it, in the background (no price window):
//   1. poe.ninja when the item has a price there (currencies, uniques,
//      runes, fragments…), times the stack size;
//   2. otherwise the trade search of Ctrl + D (same default filters), median
//      of the kept listings (atziri-price-summary), through the same rate
//      limiter as the price window.
import { parseClipboard, ItemRarity, type ParsedItem } from "@/parser";
import { ITEMS_ITERATOR, type BaseType } from "@/assets/data";
import { isFrench } from "@/web/atziri-lang";
import { pickUnidPrice, classifyLoot, type LootType, type PriceSource } from "./atziri-farm-loot";
import { AppConfig } from "@/web/Config";
import { usePoeninja } from "@/web/background/Prices";
import { useLeagues } from "@/web/background/Leagues";
import type { PriceCheckWidget } from "@/web/overlay/interfaces";
import { createPresets } from "@/web/price-check/filters/create-presets";
import {
  createTradeRequest,
  requestTradeResultList,
  requestResults,
} from "@/web/price-check/trade/pathofexile-trade";
import { summarizeListings } from "@/web/price-check/atziri-price-summary";
import { rates, requestFreshRates } from "./atziri-money";

export interface LootPrice {
  value: number | null; // divines, null: not found
  source?: PriceSource;
  low?: boolean; // low confidence (few listings / sellers)
  note?: string; // unidentified unique: which uniques it can be
  type?: LootType; // kind of item (Farm > Stats, gains by kind)
}

function typeOf(item: ParsedItem): LootType {
  return classifyLoot({
    rarity: item.rarity,
    category: item.category,
    refName: item.info.refName,
    stackable: (item.stackSize?.max ?? 0) > 1,
  });
}

/** uniques that an unidentified unique of this base can be (as Ctrl + D does) */
function possibleUniques(item: ParsedItem): BaseType[] {
  const base = item.info.refName;
  const out: BaseType[] = [];
  for (const m of ITEMS_ITERATOR(JSON.stringify(base))) {
    if (m.namespace === "UNIQUE" && m.unique?.base === base && !out.some((x) => x.refName === m.refName)) {
      out.push(m);
    }
  }
  return out;
}

function ninjaPrice(item: ParsedItem): number | null {
  const ninja = usePoeninja();
  const price = ninja.findPriceByQuery({
    ns: item.info.namespace,
    name: item.info.refName,
  });
  if (!price) return null;
  return price.primaryValue * (item.stackSize?.value ?? 1);
}

async function tradeSearch(
  item: ParsedItem,
): Promise<{ value: number; listings: number; low: boolean } | null> {
  const widget = AppConfig<PriceCheckWidget>("price-check");
  const league = useLeagues().selectedId.value;
  if (!widget || !league) return null;
  const { presets, active } = createPresets(item, {
    league,
    currency: "exalted_divine",
    listingType: undefined,
    collapseListings: widget.collapseListings,
    activateStockFilter: widget.activateStockFilter,
    searchStatRange: widget.searchStatRange,
    useEn:
      (AppConfig().language === "cmn-Hant" && AppConfig().realm === "pc-ggg") ||
      AppConfig().preferredTradeSite === "www",
    defaultAllSelected: widget.defaultAllSelected,
  });
  const preset = presets.find((p) => p.id === active) ?? presets[0];
  if (!preset) return null;
  const request = createTradeRequest(preset.filters, preset.stats, item);
  const list = await requestTradeResultList(request, preset.filters.trade.league);
  if (!list.result.length) return null;
  const results = await requestResults(list.id, list.result.slice(0, 10), {
    accountName: AppConfig().accountName,
  });
  requestFreshRates();
  const summary = summarizeListings(list.total, results, rates.value);
  if (!summary) return null;
  return { value: summary.median, listings: summary.sample - summary.ignored - summary.ignoredHigh, low: summary.confidence === "low" };
}

async function tradePrice(item: ParsedItem): Promise<LootPrice> {
  const r = await tradeSearch(item);
  return r ? { value: r.value, source: "trade", low: r.low } : { value: null };
}

/** price of the copied item in divines (ninja, else trade), never throws */
export async function priceLoot(clipboard: string): Promise<LootPrice> {
  try {
    const parsed = parseClipboard(clipboard);
    if (!parsed.isOk()) return { value: null };
    const item = parsed.value;
    // unidentified unique: priced from the uniques possible on its base
    if (item.rarity === ItemRarity.Unique && item.isUnidentified && !item.info.unique) {
      const ninja = usePoeninja();
      const cands = possibleUniques(item).map((u) => ({
        name: u.name,
        price: ninja.findPriceByQuery({ ns: "UNIQUE", name: u.refName })?.primaryValue ?? null,
      }));
      // several uniques possible: the trade price of unidentified ones of
      // this base (Ctrl + D filters: unique, this base, not identified)
      const trade =
        cands.length > 1 || cands[0]?.price == null
          ? await tradeSearch(item).catch(() => null)
          : null;
      return { ...pickUnidPrice(cands, trade, isFrench()), type: "unique" };
    }
    const fromNinja = ninjaPrice(item);
    if (fromNinja != null) return { value: fromNinja, source: "ninja", type: typeOf(item) };
    // normal / unidentified items have no meaningful trade price
    if (item.isUnidentified || item.rarity === ItemRarity.Normal) return { value: null };
    return { ...(await tradePrice(item)), type: typeOf(item) };
  } catch {
    return { value: null };
  }
}
