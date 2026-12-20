import { beforeEach, describe, expect, it } from "vitest";
import { ItemCategory, ItemRarity, ParsedItem } from "@/parser";
import { init } from "@/assets/data";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { RateLimiter } from "@/web/price-check/trade/RateLimiter";
import {
  emptyListText,
  queueSeconds,
  tradeErrorText,
} from "@/web/price-check/trade/atziri-trade-messages";
import { createTestCreateOptions, createTestItem } from "@specs/helper";
import { setupTests } from "@specs/vitest.setup";

function make(rarity: ItemRarity, category = ItemCategory.Focus): ParsedItem {
  return { ...createTestItem(), rarity, category };
}

function sentRarity(item: ParsedItem, exact: boolean, off = false) {
  const filters = createFilters(item, { ...createTestCreateOptions(), exact });
  if (off) filters.rarity!.disabled = true;
  return createTradeRequest(filters, [], item).query.filters.type_filters
    ?.filters.rarity?.option;
}

describe("rarity sent to the trade site", () => {
  beforeEach(async () => {
    setupTests();
    await init("en");
  });

  it.each([
    [ItemRarity.Normal, "normal"],
    [ItemRarity.Magic, "magic"],
    [ItemRarity.Rare, "rare"],
  ])("%s: exact rarity in both presets, all when off", (rarity, option) => {
    expect(sentRarity(make(rarity), false)).toBe(option);
    expect(sentRarity(make(rarity), true)).toBe(option);
    expect(sentRarity(make(rarity), false, true)).toBe("nonunique");
  });

  it("tablets stay compared to every rarity", () => {
    const item = make(ItemRarity.Magic, ItemCategory.Tablet);
    expect(sentRarity(item, true)).toBe("nonunique");
  });

  it("uniques are unchanged", () => {
    expect(sentRarity(make(ItemRarity.Unique), true)).toBeUndefined();
  });
});

describe("texts of the empty list", () => {
  beforeEach(() => setupTests());

  it("tells loading, waiting, sold and not found apart", () => {
    const base = {
      loading: true,
      waitSeconds: 0,
      total: 5,
      rarityFilter: true,
    };
    const texts = [
      emptyListText(base),
      emptyListText({ ...base, waitSeconds: 12 }),
      emptyListText({ ...base, loading: false }),
      emptyListText({ ...base, loading: false, total: 0 }),
      emptyListText({
        ...base,
        loading: false,
        total: 0,
        rarityFilter: false,
      }),
    ];
    expect(new Set(texts).size).toBe(5);
    expect(texts[1]).toContain("12 s");
  });

  it("gives the seconds of the rate limit error", () => {
    expect(tradeErrorText("Retry after 42 seconds")).toContain("42 s");
    expect(tradeErrorText("other")).toBe("Error: other");
  });

  it("counts the wait only when a request is queued", () => {
    const rl = new RateLimiter(1, 10);
    rl.wait();
    expect(queueSeconds([rl])).toBe(0);
    rl.wait();
    expect(queueSeconds([rl])).toBeGreaterThanOrEqual(9);
    expect(queueSeconds([rl])).toBeLessThanOrEqual(10);
  });
});
