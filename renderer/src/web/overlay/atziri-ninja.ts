// Atziri Exchange: reads a poe.ninja PoE2 exchange overview in Divine Orbs.
// Since PoE2 1.0 ("Conquerors of Wraeclast") poe.ninja may quote prices in
// Exalted Orbs ("primary": "exalted", rates per 1 Exalted). Everything in the
// overlay counts in Divine Orbs, so values and rates are converted here.

export interface NinjaExchangeData {
  core?: { rates?: Record<string, number>; primary?: string };
  lines?: Array<{
    id: string;
    primaryValue: number;
    volumePrimaryValue?: number;
    sparkline?: { totalChange: number; data: Array<number | null> };
  }>;
  items?: Array<{
    id: string;
    name: string;
    image?: string;
    detailsId: string;
  }>;
}

export interface NinjaExchangeRates {
  /** Divine Orbs per unit of the currency the overview is quoted in */
  divPerPrimary?: number;
  chaosPerDivine?: number;
  exaltedPerDivine?: number;
}

const ok = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

export function ninjaExchangeRates(data: NinjaExchangeData): NinjaExchangeRates {
  const primary = data.core?.primary ?? "divine";
  const rates = data.core?.rates ?? {};
  // value of one unit of each currency, in the primary currency (from lines)
  const lineValue = (id: string) =>
    data.lines?.find((l) => l.id === id)?.primaryValue;
  // units of a currency for one primary unit
  const perPrimary = (id: string): number | undefined => {
    if (id === primary) return 1;
    if (ok(rates[id])) return rates[id];
    const v = lineValue(id);
    return ok(v) ? 1 / v : undefined;
  };
  const divPerPrimary = perPrimary("divine");
  if (!ok(divPerPrimary)) return {};
  const perDivine = (id: string) => {
    const p = perPrimary(id);
    return ok(p) ? p / divPerPrimary : undefined;
  };
  return {
    divPerPrimary,
    chaosPerDivine: perDivine("chaos"),
    exaltedPerDivine: perDivine("exalted"),
  };
}

/** poe.ninja now sends full image URLs; older answers sent a path */
export function ninjaIconUrl(image?: string): string | undefined {
  if (!image) return undefined;
  return /^https?:\/\//.test(image) ? image : `https://web.poecdn.com${image}`;
}
