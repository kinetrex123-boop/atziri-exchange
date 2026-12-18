// Atziri Exchange: Ritual rewards. Hover a reward of the Favours window and
// press the hotkey (Alt + T by default): the item is copied (price from
// poe.ninja, else the trade search, like Ctrl + T "Divines auto") and the
// screen is read (tribute cost under the icon, tribute left). A panel lists
// the rewards by divines per 1 000 tribute, with buy / defer advice.
import { shallowRef } from "vue";
import { Host } from "@/web/background/IPC";
import { usePoeninja } from "@/web/background/Prices";
import { lootLabel } from "./atziri-farm-capture";
import { priceLoot } from "./atziri-farm-price";
import { pickCost, pickTooltipCost, pickTribute, type RitualEntry } from "./atziri-ritual-calc";

export interface RitualState {
  entries: RitualEntry[];
  tribute: number | null;
  reading: boolean; // screen being read
  at: number; // last change
}

export const ritual = shallowRef<RitualState | null>(null);

// a new Favours window: the list starts over after a long pause
const NEW_WINDOW_MS = 8 * 60_000;
// the panel hides itself after a while without hotkey
const HIDE_AFTER_MS = 2 * 60_000;
// the item copy and the screen reading of one press are paired in this time
const PAIR_MS = 6000;

let hideTimer: ReturnType<typeof setTimeout> | undefined;
let lastEntry: { id: string; at: number } | undefined;
let lastCost: { cost: number; at: number } | undefined;

export function hideRitual() {
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = undefined;
  // the list is kept: the next press within a few minutes adds to it
  if (ritual.value) ritual.value = null;
  kept = current;
}

// list kept while the panel is hidden
let kept: RitualState | null = null;
let current: RitualState | null = null;

function update(fn: (s: RitualState) => RitualState) {
  const now = Date.now();
  let base = ritual.value ?? kept;
  if (!base || now - base.at > NEW_WINDOW_MS) {
    base = { entries: [], tribute: null, reading: false, at: now };
  }
  const next = { ...fn(base), at: now };
  current = next;
  kept = null;
  ritual.value = next;
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideRitual, HIDE_AFTER_MS);
}

function setEntry(id: string, patch: Partial<RitualEntry>) {
  update((s) => ({
    ...s,
    entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
  }));
}

let started = false;
export function initRitual() {
  if (started) return;
  started = true;
  const ninja = usePoeninja();

  Host.onEvent("MAIN->CLIENT::item-text", (e) => {
    if (e.target !== "atziri-ritual-add") return;
    const label = lootLabel(e.clipboard);
    if (!label) return;
    ninja.queuePricesFetch();
    const now = Date.now();
    const cost = lastCost && now - lastCost.at < PAIR_MS ? lastCost.cost : null;
    lastCost = undefined;
    let id = "";
    update((s) => {
      const same = s.entries.find((x) => x.label === label);
      if (same) {
        id = same.id;
        return {
          ...s,
          entries: s.entries.map((x) =>
            x.id === id ? { ...x, pending: true, cost: cost ?? x.cost, at: now } : x,
          ),
        };
      }
      id = (now % 1e8).toString(36) + Math.random().toString(36).slice(2, 5);
      return {
        ...s,
        entries: [...s.entries, { id, label, value: null, pending: true, cost, at: now }],
      };
    });
    lastEntry = cost == null ? { id, at: now } : undefined;
    priceLoot(e.clipboard).then((p) => setEntry(id, { value: p.value, low: p.low, pending: false }));
  });

  Host.onEvent("MAIN->CLIENT::atziri-ocr", (e) => {
    if (e.target !== "atziri-ritual") return;
    if (e.status === "scanning") {
      update((s) => ({ ...s, reading: true }));
      return;
    }
    if (e.status === "error" || !e.cursor) {
      update((s) => ({ ...s, reading: false }));
      return;
    }
    const cost = pickTooltipCost(e.lines) ?? pickCost(e.lines, e.cursor, e.height);
    const tribute = pickTribute(e.lines);
    const now = Date.now();
    const target = lastEntry && now - lastEntry.at < PAIR_MS ? lastEntry.id : undefined;
    if (cost != null && !target) lastCost = { cost, at: now };
    lastEntry = undefined;
    update((s) => ({
      ...s,
      reading: false,
      tribute: tribute ?? s.tribute,
      entries:
        target && cost != null
          ? s.entries.map((x) => (x.id === target ? { ...x, cost } : x))
          : s.entries,
    }));
  });
}
