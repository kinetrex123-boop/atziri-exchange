// Atziri Exchange: name of a .filter saved by the Filtre tab (pure, tested in
// renderer/specs/web/atziri-filter-name.test.ts)
/** next free name: "Atziri.filter", "Atziri (1).filter"… (never overwrites) */
export function freeFilterName(name: string, exists: (n: string) => boolean): string {
  const clean = name.replace(/[\/:*?"<>|]/g, "_") || "filtre.filter";
  if (!exists(clean)) return clean;
  const dot = clean.toLowerCase().endsWith(".filter") ? clean.length - 7 : clean.length;
  const base = clean.slice(0, dot);
  const ext = clean.slice(dot);
  for (let i = 1; i < 1000; i++) {
    const n = `${base} (${i})${ext}`;
    if (!exists(n)) return n;
  }
  return `${base} (${Date.now()})${ext}`;
}

