import { beforeEach, describe, expect, it, vi } from "vitest";
import { ItemFilters } from "@/web/price-check/filters/interfaces";
import { ParsedItem } from "@/parser";
import { useTradeApi } from "@/web/price-check/trade/trade-api";
import {
  createTradeRequest,
  PricingResult,
  requestResults,
  requestTradeResultList,
} from "@/web/price-check/trade/pathofexile-trade";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";

vi.mock("@/web/price-check/trade/pathofexile-trade", () => {
  return {
    createTradeRequest: vi.fn(),
    requestTradeResultList: vi.fn(),
    requestResults: vi.fn(),
  };
});

describe("useTradeApi", () => {
  let composableResult: ReturnType<typeof useTradeApi>;

  beforeEach(async () => {
    setupTests();
    await init("en");
    composableResult = useTradeApi();
    vi.clearAllMocks();
  });

  it("initializes error and results as empty", () => {
    expect(composableResult.error.value).toBeNull();
    expect(composableResult.searchResult.value).toBeNull();
  });

  it("when trade request throws, error is set", async () => {
    vi.mocked(createTradeRequest).mockImplementation(() => {
      throw new Error("test");
    });

    expect(composableResult.error.value).toBeNull();
    await composableResult.search({} as ItemFilters, [], {} as ParsedItem);
    expect(composableResult.error.value).toBe("test");
    expect(createTradeRequest).toHaveBeenCalled();
  });

  it.each([
    [1, 1],
    [10, 1],
    [11, 2],
    [20, 2],
    [21, 3],
  ])(
    "%#. when result list has %i result(s), requestResults is called %i time(s)",
    async (resultCount, expectedCalls) => {
      vi.mocked(createTradeRequest).mockReturnValue(
        {} as ReturnType<typeof createTradeRequest>,
      );
      vi.mocked(requestTradeResultList).mockResolvedValue({
        id: "test",
        result: Array.from({ length: resultCount }, (_, i) => `test-${i}`),
        total: resultCount,
        inexact: false,
      });
      vi.mocked(requestResults).mockResolvedValue([
        {} as unknown as PricingResult,
      ]);

      expect(composableResult.error.value).toBeNull();
      await composableResult.search(
        { trade: { league: "test" } } as ItemFilters,
        [],
        {} as ParsedItem,
      );
      expect(composableResult.error.value).toBeNull();
      expect(requestResults).toHaveBeenCalledTimes(expectedCalls);
    },
  );
});

describe("useTradeApi: loading state (Atziri)", () => {
  const filters = { trade: { league: "test" } } as ItemFilters;

  it("stays loading until the listings arrive", async () => {
    const api = useTradeApi();
    let send!: (r: PricingResult[]) => void;
    vi.mocked(createTradeRequest).mockReturnValue(
      {} as ReturnType<typeof createTradeRequest>,
    );
    vi.mocked(requestTradeResultList).mockResolvedValue({
      id: "test",
      result: ["a"],
      total: 1,
      inexact: false,
    });
    vi.mocked(requestResults).mockReturnValue(
      new Promise((resolve) => {
        send = resolve;
      }),
    );
    const done = api.search(filters, [], {} as ParsedItem);
    await vi.waitFor(() => expect(api.searchResult.value?.total).toBe(1));
    expect(api.loading.value).toBe(true);
    send([]);
    await done;
    expect(api.loading.value).toBe(false);
  });

  it("an older search that fails does not touch the current one", async () => {
    const api = useTradeApi();
    let fail!: (e: Error) => void;
    vi.mocked(requestTradeResultList)
      .mockReturnValueOnce(
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
      )
      .mockReturnValueOnce(new Promise(() => {}));
    const old = api.search(filters, [], {} as ParsedItem);
    const current = api.search(filters, [], {} as ParsedItem);
    fail(new Error("old"));
    await old;
    expect(api.error.value).toBeNull();
    expect(current).toBeInstanceOf(Promise);
    expect(api.loading.value).toBe(true);
  });
});
