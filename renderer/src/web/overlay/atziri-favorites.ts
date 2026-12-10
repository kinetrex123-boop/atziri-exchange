// Atziri Exchange: favorite items of the Economy tab and their price alerts
import { shallowRef, watch } from "vue";

export type AlertDir = "both" | "up" | "down";

export interface Favorite {
  type: string; // poe.ninja category type (Currency, Essences...)
  ns: string;
  name: string; // English reference name
  variant?: string;
  refPrice: number; // Divine Orbs when starred, base of the alert
  addedAt: number;
  /** own threshold in %, global threshold when missing */
  threshold?: number;
  /** which moves raise an alert, both when missing */
  dir?: AlertDir;
  /** direction already announced by the in-game banner (no repeat) */
  notified?: 1 | -1;
}

const FAV_KEY = "atziri-favorites";
const THRESHOLD_KEY = "atziri-favorites-threshold";
const TOAST_KEY = "atziri-favorites-toast";

function load<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore unavailable storage
  }
}

export const favorites = shallowRef<Favorite[]>(load(FAV_KEY, []));
/** Alert when the price moved by at least this many percent since starred */
export const alertThreshold = shallowRef<number>(load(THRESHOLD_KEY, 10));
/** Show a banner over the game when a favorite crosses its threshold */
export const toastEnabled = shallowRef<boolean>(load(TOAST_KEY, true));

watch(favorites, (v) => save(FAV_KEY, v));
watch(alertThreshold, (v) => save(THRESHOLD_KEY, v));
watch(toastEnabled, (v) => save(TOAST_KEY, v));

export function favKey(f: { type: string; name: string; variant?: string }) {
  return `${f.type}|${f.name}|${f.variant ?? ""}`;
}

export function isFavorite(type: string, name: string, variant?: string) {
  const key = favKey({ type, name, variant });
  return favorites.value.some((f) => favKey(f) === key);
}

export function toggleFavorite(fav: Omit<Favorite, "addedAt">) {
  const key = favKey(fav);
  if (favorites.value.some((f) => favKey(f) === key)) {
    favorites.value = favorites.value.filter((f) => favKey(f) !== key);
  } else {
    favorites.value = [...favorites.value, { ...fav, addedAt: Date.now() }];
  }
}

/** Resets the alert base of a favorite to its current price */
export function acknowledgeAlert(key: string, price: number) {
  favorites.value = favorites.value.map((f) =>
    favKey(f) === key ? { ...f, refPrice: price, notified: undefined } : f,
  );
}

/** Own threshold and direction of a favorite (threshold null = global) */
export function setFavoriteOptions(
  key: string,
  opts: { threshold: number | null; dir: AlertDir },
) {
  favorites.value = favorites.value.map((f) =>
    favKey(f) === key
      ? {
          ...f,
          threshold:
            opts.threshold != null && opts.threshold > 0
              ? opts.threshold
              : undefined,
          dir: opts.dir === "both" ? undefined : opts.dir,
          notified: undefined,
        }
      : f,
  );
}

/** % change since starred */
export function changeSince(fav: Favorite, price: number | undefined) {
  if (price == null || !fav.refPrice) return 0;
  return ((price - fav.refPrice) / fav.refPrice) * 100;
}

export function thresholdOf(fav: Favorite) {
  return fav.threshold ?? alertThreshold.value;
}

/** 1: alert up, -1: alert down, 0: no alert (threshold and direction) */
export function alertSign(
  fav: Favorite,
  price: number | undefined,
): 0 | 1 | -1 {
  const change = changeSince(fav, price);
  if (!change || Math.abs(change) < thresholdOf(fav)) return 0;
  const sign = change > 0 ? 1 : -1;
  const dir = fav.dir ?? "both";
  if (dir === "up" && sign < 0) return 0;
  if (dir === "down" && sign > 0) return 0;
  return sign;
}

// --- in-game banner ---
export interface PriceToastItem {
  key: string;
  name: string;
  icon?: string;
  change: number;
  fromText: string;
  toText: string;
  threshold: number;
}

/** Banner shown over the game, null when hidden */
export const priceToast = shallowRef<{
  id: number;
  items: PriceToastItem[];
} | null>(null);
export const TOAST_MS = 8000;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function hidePriceToast() {
  if (toastTimer) clearTimeout(toastTimer);
  priceToast.value = null;
}

function showPriceToast(items: PriceToastItem[]) {
  if (toastTimer) clearTimeout(toastTimer);
  priceToast.value = { id: Date.now(), items };
  toastTimer = setTimeout(() => (priceToast.value = null), TOAST_MS);
}

/**
 * Checks every favorite against its current price: a favorite that just
 * crossed its threshold is announced once (banner), until its price comes
 * back under the threshold or the alert is reset.
 */
export function checkAlerts(
  current: (fav: Favorite) =>
    | { price: number; item: Omit<PriceToastItem, "change" | "threshold"> }
    | undefined,
) {
  const toasts: PriceToastItem[] = [];
  let changed = false;
  const next = favorites.value.map((f) => {
    const cur = current(f);
    if (!cur) return f;
    const sign = alertSign(f, cur.price);
    if (sign === 0) {
      if (f.notified == null) return f;
      changed = true;
      return { ...f, notified: undefined };
    }
    if (f.notified === sign) return f;
    changed = true;
    toasts.push({
      ...cur.item,
      change: changeSince(f, cur.price),
      threshold: thresholdOf(f),
    });
    return { ...f, notified: sign };
  });
  if (changed) favorites.value = next;
  if (toasts.length && toastEnabled.value) showPriceToast(toasts);
}
