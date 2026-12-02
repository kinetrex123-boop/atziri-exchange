// Atziri Exchange: "Valeur exacte" of the price window (Ctrl + D). Remembered
// on this PC (atziri-exact-values, in the backup like every atziri-… key): when
// it is on, the next Ctrl + D opens with every value at the exact roll, before
// the first search; turned off, the margins of before come back.
import { shallowRef, toRaw, watch } from "vue";

export const EXACT_KEY = "atziri-exact-values";

interface RollLike {
  value: number;
  min: number | "" | undefined;
  max: number | "" | undefined;
}
interface FilterLike {
  roll?: RollLike;
}
export type SavedRolls = WeakMap<object, { min: RollLike["min"]; max: RollLike["max"] }>;

function loadExact(): boolean {
  try {
    return localStorage.getItem(EXACT_KEY) === "1";
  } catch {
    return false;
  }
}

/** state of the button, shared by every price window */
export const exactValues = shallowRef<boolean>(loadExact());
watch(exactValues, (on) => {
  try {
    localStorage.setItem(EXACT_KEY, on ? "1" : "0");
  } catch {
    // storage unavailable: kept for this session only
  }
});

/** margins of before, per filter (forgotten with the filters) */
export const savedRolls: SavedRolls = new WeakMap();

const empty = (v: RollLike["min"]) => v === undefined || v === "";

/**
 * Every value at the exact roll, keeping the side the filter searches on (min,
 * or max when inverted). A filter already set to exact is left as it is.
 */
export function applyExact(filters: FilterLike[], saved: SavedRolls = savedRolls) {
  for (const filter of filters) {
    const roll = filter.roll;
    const key = toRaw(filter);
    if (!roll || saved.has(key)) continue;
    saved.set(key, { min: roll.min, max: roll.max });
    if (!empty(roll.min)) roll.min = roll.value;
    if (!empty(roll.max)) roll.max = roll.value;
    if (empty(roll.min) && empty(roll.max)) roll.min = roll.value;
  }
}

/** back to the margins of before */
export function restoreMargins(filters: FilterLike[], saved: SavedRolls = savedRolls) {
  for (const filter of filters) {
    const roll = filter.roll;
    const key = toRaw(filter);
    const before = saved.get(key);
    if (!roll || !before) continue;
    roll.min = before.min;
    roll.max = before.max;
    saved.delete(key);
  }
}
