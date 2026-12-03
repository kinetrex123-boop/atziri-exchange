// Atziri Exchange: Farm > Stats. Profit curve of a session (run after run)
// and the comparison of all the sessions, computed from the journal only
// (no new input). Lines still waiting ("en attente", no divines) are left out.
import { totals, mapTime, type FarmSession } from "./atziri-farm";
import { lootValue, lootName, lootType, LOOT_TYPES, type LootType } from "./atziri-farm-loot";

export interface CurvePoint {
  run: number; // 1, 2, 3… (played maps only)
  name: string;
  profit: number; // this run: divines − its share of the investment
  cumulative: number; // net profit so far
  gross: number; // divines gained so far, without the investment
  perHour: number | null; // net divines per hour so far
}

export function sessionCurve(sess: FarmSession, now: number): CurvePoint[] {
  // the investment is spread over the runs played, so the end of the curve
  // is the profit of the session (same figure as in the table)
  const played = sess.maps.filter((m) => m.divines != null).length;
  const share = played ? sess.invested / played : 0;
  const out: CurvePoint[] = [];
  let cumulative = 0;
  let gross = 0;
  let ms = 0;
  for (const m of sess.maps) {
    if (m.divines == null) continue;
    const profit = m.divines - share;
    cumulative += profit;
    gross += m.divines;
    ms += mapTime(m, now);
    const hours = ms / 3600000;
    out.push({
      run: out.length + 1,
      name: m.name,
      profit,
      cumulative,
      gross,
      perHour: hours > 1 / 60 ? cumulative / hours : null,
    });
  }
  return out;
}

export interface SessionRow {
  id: number;
  title: string;
  maps: number; // played maps
  timeMs: number; // time inside the played maps
  avgMapMs: number | null;
  invested: number;
  gained: number;
  profit: number;
  profitPerMap: number | null;
  perHour: number | null;
  /** divines needed per run to cover the investment (null: no run) */
  breakEven: number | null;
  /** net divines per real hour (hideout included, pauses left out) */
  realPerHour: number | null;
}

export function sessionRows(sessions: FarmSession[], now: number, pauseMin = 10): SessionRow[] {
  return sessions.map((s) => {
    const t = totals(s, now);
    const played = s.maps.filter((m) => m.divines != null);
    const timeMs = played.reduce((a, m) => a + mapTime(m, now), 0);
    return {
      id: s.id,
      title: s.title,
      maps: played.length,
      timeMs,
      avgMapMs: played.length ? timeMs / played.length : null,
      invested: s.invested,
      gained: t.gained,
      profit: t.profit,
      profitPerMap: t.profitPerMap,
      perHour: t.perHour,
      breakEven: breakEven(s).needed,
      realPerHour: realTime(s, now, pauseMin).perHour,
    };
  });
}

export type SortKey = Exclude<keyof SessionRow, "id">;

/** sorted copy; missing values (no map yet) always last */
export function sortRows(rows: SessionRow[], key: SortKey, desc: boolean): SessionRow[] {
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    const c = typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number);
    return desc ? -c : c;
  });
}

/** SVG path of the curve in a w × h box, plus the position of each point */
export function curveLayout(points: CurvePoint[], w: number, h: number, pad = 24) {
  if (!points.length) return { path: "", grossPath: "", dots: [] as Array<{ x: number; y: number }>, zeroY: h / 2, min: 0, max: 0 };
  const values = points.flatMap((p) => [p.cumulative, p.gross]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const x = (i: number) => pad + (points.length === 1 ? (w - 2 * pad) / 2 : (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => pad + ((max - v) * (h - 2 * pad)) / span;
  const dots = points.map((p, i) => ({ x: x(i), y: y(p.cumulative) }));
  const path = dots.map((d, i) => `${i ? "L" : "M"}${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(" ");
  // second, discreet line: what the runs brought in, investment left out
  const grossPath = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.gross).toFixed(1)}`)
    .join(" ");
  return { path, grossPath, dots, zeroY: y(0), min, max };
}

// ---- break-even: divines a run must bring to cover the investment ----
export function breakEven(sess: FarmSession): {
  runs: number;
  needed: number | null; // invested / runs played
  average: number | null; // gained / runs played
  gap: number | null; // average − needed (≥ 0: profitable)
} {
  const played = sess.maps.filter((m) => m.divines != null);
  if (!played.length) return { runs: 0, needed: null, average: null, gap: null };
  const gained = played.reduce((a, m) => a + (m.divines ?? 0), 0);
  const needed = sess.invested / played.length;
  const average = gained / played.length;
  return { runs: played.length, needed, average, gap: average - needed };
}

// ---- best loots of a session ----
export interface TopLoot {
  name: string;
  value: number;
  source: string; // "ninja", "trade", "trade (faible)"… or "" (typed by hand)
  line: number; // line of the journal (1, 2…)
  mapId: number;
  mapName: string;
}

/** source written after the price: "≈ 2 div · ninja · note [type]" -> "ninja" */
function sourceOf(loot: string): string {
  const m = loot.match(/≈\s*[0-9.,]+\s*div\s*·\s*([^·[]+)/i);
  return m ? m[1].trim() : "";
}

export function topLoots(sess: FarmSession, n = 5): TopLoot[] {
  const out: TopLoot[] = [];
  sess.maps.forEach((m, i) => {
    for (const l of m.loots) {
      const v = lootValue(l);
      if (v == null || v <= 0) continue;
      out.push({ name: lootName(l), value: v, source: sourceOf(l), line: i + 1, mapId: m.id, mapName: m.name });
    }
  });
  return out.sort((a, b) => b.value - a.value).slice(0, n);
}

// ---- gains by kind of loot ----
export interface GainPart {
  id: LootType | "nondetaille";
  value: number; // divines
  share: number; // 0..1 of the gains of the session
}

/**
 * The gains of the session split by kind of loot (from the priced loots,
 * kind written by Divines auto; untagged: "autre"). Divines typed for a run
 * beyond the sum of its priced loots count as "nondetaille".
 */
export function gainsByType(sess: FarmSession): GainPart[] {
  const sums = new Map<GainPart["id"], number>();
  const add = (id: GainPart["id"], v: number) => sums.set(id, (sums.get(id) ?? 0) + v);
  for (const m of sess.maps) {
    if (m.divines == null) continue;
    let priced = 0;
    for (const l of m.loots) {
      const v = lootValue(l);
      if (v == null || v <= 0) continue;
      add(lootType(l), v);
      priced += v;
    }
    const rest = m.divines - priced;
    if (rest > 0.005) add("nondetaille", rest);
  }
  const total = [...sums.values()].reduce((a, v) => a + v, 0);
  return LOOT_TYPES.filter((t) => (sums.get(t.id) ?? 0) > 0).map((t) => ({
    id: t.id,
    value: Math.round((sums.get(t.id) ?? 0) * 100) / 100,
    share: total ? (sums.get(t.id) ?? 0) / total : 0,
  }));
}

// ---- real div/h: time from the first map to the last one, hideout included ----
export const PAUSE_KEY = "atziri-farm-pause-min";
export function loadPauseMin(): number {
  try {
    const v = Number(localStorage.getItem(PAUSE_KEY));
    return Number.isFinite(v) && v >= 1 && v <= 240 ? v : 10;
  } catch {
    return 10;
  }
}

export interface RealTime {
  runs: number; // runs with entry / exit times
  partial: boolean; // some played runs have no times (older journal)
  wallMs: number; // real time, pauses left out
  mapMs: number; // time inside the maps of these runs
  outsideShare: number | null; // part of the real time outside the maps
  perHour: number | null; // net divines per real hour
}

/**
 * Real time of a session, from the entry/exit times of its runs: the time of
 * each run (from its first entry to its last exit, hideout trips included)
 * and the gaps between runs. A gap longer than the pause threshold counts as
 * a pause and is left out (same inside a run).
 */
export function realTime(sess: FarmSession, now: number, pauseMin = 10): RealTime {
  const pause = pauseMin * 60000;
  const played = sess.maps.filter((m) => m.divines != null || m.enteredAt != null);
  const stamped = played.filter((m) => m.firstAt != null);
  const empty: RealTime = { runs: 0, partial: played.length > 0, wallMs: 0, mapMs: 0, outsideShare: null, perHour: null };
  if (!stamped.length) return empty;
  let wall = 0;
  let mapMs = 0;
  let gained = 0;
  let prevEnd: number | null = null;
  for (const m of stamped) {
    const start = m.firstAt!;
    const end = m.enteredAt != null ? now : (m.lastAt ?? start + m.timeMs);
    const inMap = mapTime(m, now);
    const span = Math.max(inMap, end - start);
    // a long stop inside the run (hideout, afk) is a pause too
    wall += span - inMap > pause ? inMap : span;
    if (prevEnd != null) {
      const gap = start - prevEnd;
      if (gap > 0 && gap <= pause) wall += gap;
    }
    prevEnd = end;
    mapMs += inMap;
    gained += m.divines ?? 0;
  }
  const playedCount = sess.maps.filter((m) => m.divines != null).length;
  const share = playedCount ? sess.invested / playedCount : 0;
  const profit = gained - share * stamped.filter((m) => m.divines != null).length;
  const hours = wall / 3600000;
  return {
    runs: stamped.length,
    partial: stamped.length < played.length,
    wallMs: wall,
    mapMs,
    outsideShare: wall > 0 ? Math.max(0, 1 - mapMs / wall) : null,
    perHour: hours >= 0.25 ? profit / hours : null,
  };
}

// ---- top 3 sessions (podium) ----
export const PODIUM_MIN_MS = 30 * 60000;

/**
 * The most profitable sessions, by real div/h (in-map div/h when the runs have
 * no times). Sessions with less than 30 min of maps are left out: their div/h
 * is misleading (a big investment over a few minutes).
 */
export function topSessions(rows: SessionRow[], n = 3): Array<SessionRow & { score: number }> {
  return rows
    .filter((r) => r.timeMs >= PODIUM_MIN_MS)
    .map((r) => ({ ...r, score: (r.realPerHour ?? r.perHour) as number }))
    .filter((r) => r.score != null && Number.isFinite(r.score))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}
