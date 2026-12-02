// Atziri Exchange: Farm > Stats. Profit curve of a session (run after run)
// and the comparison of all the sessions, computed from the journal only
// (no new input). Lines still waiting ("en attente", no divines) are left out.
import { totals, mapTime, type FarmSession } from "./atziri-farm";

export interface CurvePoint {
  run: number; // 1, 2, 3… (played maps only)
  name: string;
  profit: number; // this run: divines − its share of the investment
  cumulative: number; // net profit so far
  perHour: number | null; // net divines per hour so far
}

export function sessionCurve(sess: FarmSession, now: number): CurvePoint[] {
  // the investment is spread over the runs played, so the end of the curve
  // is the profit of the session (same figure as in the table)
  const played = sess.maps.filter((m) => m.divines != null).length;
  const share = played ? sess.invested / played : 0;
  const out: CurvePoint[] = [];
  let cumulative = 0;
  let ms = 0;
  for (const m of sess.maps) {
    if (m.divines == null) continue;
    const profit = m.divines - share;
    cumulative += profit;
    ms += mapTime(m, now);
    const hours = ms / 3600000;
    out.push({
      run: out.length + 1,
      name: m.name,
      profit,
      cumulative,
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
}

export function sessionRows(sessions: FarmSession[], now: number): SessionRow[] {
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
  if (!points.length) return { path: "", dots: [] as Array<{ x: number; y: number }>, zeroY: h / 2, min: 0, max: 0 };
  const values = points.map((p) => p.cumulative);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const x = (i: number) => pad + (points.length === 1 ? (w - 2 * pad) / 2 : (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => pad + ((max - v) * (h - 2 * pad)) / span;
  const dots = points.map((p, i) => ({ x: x(i), y: y(p.cumulative) }));
  const path = dots.map((d, i) => `${i ? "L" : "M"}${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(" ");
  return { path, dots, zeroY: y(0), min, max };
}
