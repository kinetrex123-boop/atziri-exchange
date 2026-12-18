// Atziri Exchange: Ritual rewards ("Favours" window), pure helpers.
// The favours show icons with their tribute cost under them, no names: the
// name comes from the hovered item (copied like Ctrl + D), the cost and the
// tribute left come from the screen text (Windows OCR).

export interface OcrLine {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RitualEntry {
  id: string;
  label: string;
  value: number | null; // divines, null: no price found
  pending: boolean; // price still searched
  low?: boolean; // low confidence price
  cost: number | null; // tribute, null: not read
  at: number;
}

export type RitualAdvice = "buy" | "defer" | "meh" | "unknown";

/** "3 900", "3,900", "3.900", "480" -> number; anything else -> null */
export function ocrInt(text: string): number | null {
  const t = text
    .trim()
    .replace(/[oO]/g, "0")
    .replace(/[lI|]/g, "1");
  if (!/^\d{1,3}(?:[   .,']?\d{3})*$/.test(t)) return null;
  const n = Number(t.replace(/\D/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Tribute cost written in the tooltip of the hovered reward:
 * "Coût :" then "1 710x (icon) Tribut" / "Cost:" "1,710x Tribute".
 */
export function pickTooltipCost(lines: OcrLine[]): number | null {
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].t.trim();
    const m = t.match(/^([\d][\d \u00a0\u202f.,']*?)\s*[xX×]\b/);
    if (!m) continue;
    const n = ocrInt(m[1]);
    if (n == null) continue;
    const prev = lines[i - 1]?.t ?? "";
    if (/tribut/i.test(t) || /co[uû]t|cost/i.test(prev)) return n;
  }
  return null;
}

/**
 * Tribute cost under the hovered icon: a line made only of a number, a bit
 * below the cursor and roughly in the same column. Positions in game pixels.
 */
export function pickCost(
  lines: OcrLine[],
  cursor: { x: number; y: number },
  height: number,
): number | null {
  const maxDx = height * 0.07;
  const above = height * 0.03;
  const below = height * 0.13;
  let best: number | null = null;
  let bestD = Infinity;
  for (const l of lines) {
    const n = ocrInt(l.t);
    if (n == null) continue;
    const cx = l.x + l.w / 2;
    const cy = l.y + l.h / 2;
    const dx = Math.abs(cx - cursor.x);
    const dy = cy - cursor.y;
    if (dx > maxDx || dy < -above || dy > below) continue;
    const d = dx + Math.abs(dy);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** tribute left, from a line like "Tribute: 2,340" / "Tribut 2 340" */
export function pickTribute(lines: OcrLine[]): number | null {
  for (const l of lines) {
    const m = l.t.match(/tribut[e]?\s*[:：]?\s*([\d][\d   .,']*)/i);
    if (!m) continue;
    const n = ocrInt(m[1].trim().replace(/[.,]$/, ""));
    if (n != null) return n;
  }
  return null;
}

/** divines for 1 000 tribute */
export function per1k(e: RitualEntry): number | null {
  if (e.value == null || !e.cost) return null;
  return (e.value / e.cost) * 1000;
}

/** most valuable set of rewards the tribute left can pay (exact, small n) */
export function bestBasket(entries: RitualEntry[], tribute: number | null): string[] {
  if (tribute == null) return [];
  const items = entries.filter((e) => e.value != null && e.value > 0 && e.cost != null && e.cost <= tribute);
  // 2^n subsets: the window never holds more than ~20 rewards
  if (items.length > 16) {
    items.sort((a, b) => (per1k(b) ?? 0) - (per1k(a) ?? 0));
    const out: string[] = [];
    let left = tribute;
    for (const e of items) {
      if (e.cost! <= left) {
        out.push(e.id);
        left -= e.cost!;
      }
    }
    return out;
  }
  let bestMask = 0;
  let bestValue = 0;
  for (let mask = 1; mask < 1 << items.length; mask++) {
    let cost = 0;
    let value = 0;
    for (let i = 0; i < items.length; i++) {
      if (mask & (1 << i)) {
        cost += items[i].cost!;
        value += items[i].value!;
      }
    }
    if (cost <= tribute && value > bestValue) {
      bestValue = value;
      bestMask = mask;
    }
  }
  return items.filter((_, i) => bestMask & (1 << i)).map((e) => e.id);
}

/**
 * Buy: in the best basket (or, tribute unknown, ≥ 1 div / 1 000 tribute).
 * Defer: worth ≥ 0.5 div but too expensive for now. Meh: the rest.
 */
export function advice(e: RitualEntry, basket: string[], tribute: number | null): RitualAdvice {
  const r = per1k(e);
  if (e.pending || r == null) return "unknown";
  if (tribute != null) {
    if (basket.includes(e.id)) return "buy";
    if (e.value! >= 0.5 && e.cost! > tribute) return "defer";
    return "meh";
  }
  if (r >= 1) return "buy";
  if (e.value! >= 0.5 && e.cost! >= 2000) return "defer";
  return "meh";
}

/** rows sorted by divines per 1 000 tribute, unknown ones last */
export function sortEntries(entries: RitualEntry[]): RitualEntry[] {
  return [...entries].sort((a, b) => {
    const ra = per1k(a);
    const rb = per1k(b);
    if (ra == null && rb == null) return b.at - a.at;
    if (ra == null) return 1;
    if (rb == null) return -1;
    return rb - ra;
  });
}

/** Highest market price first; items without a price at the end, newest first */
export function sortByPrice(entries: RitualEntry[]): RitualEntry[] {
  return [...entries].sort((a, b) => {
    if (a.value == null && b.value == null) return b.at - a.at;
    if (a.value == null) return 1;
    if (b.value == null) return -1;
    return b.value - a.value;
  });
}
