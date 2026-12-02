// Atziri Exchange: library of the user's own icons ("Mon icône…", small PNG
// data URLs). Every icon imported for a method or a trade link of
// Craft > Méthodes is kept here, so it can be picked again elsewhere without
// importing it again. Removing an icon from the library does not change the
// methods / links that already use it. Saved in the localStorage
// (atziri-custom-icons, in the backup like every atziri-… key).
import { shallowRef, watch } from "vue";
import { readJson, writeItem, setAside } from "@/web/atziri-storage";

export const ICON_LIB_KEY = "atziri-custom-icons";

export interface LibIcon {
  id: number;
  url: string;
}
export interface IconLibrary {
  v: 1;
  icons: LibIcon[];
  /** icons already used by the methods were added once (first start) */
  seeded: boolean;
}

const isIconUrl = (u: unknown): u is string =>
  typeof u === "string" && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(u);

export function emptyLibrary(): IconLibrary {
  return { v: 1, icons: [], seeded: false };
}

export function normalizeLibrary(raw: unknown): IconLibrary | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.icons)) return null;
  const lib = emptyLibrary();
  lib.seeded = r.seeded === true;
  for (const i of r.icons) {
    const url = (i as { url?: unknown } | null)?.url;
    if (isIconUrl(url)) addIcon(lib, url, (i as { id?: unknown }).id);
  }
  return lib;
}

/** adds an icon (once: the same picture is never stored twice); returns its id */
export function addIcon(lib: IconLibrary, url: string, id?: unknown): number {
  const found = lib.icons.find((i) => i.url === url);
  if (found) return found.id;
  let nid = typeof id === "number" && Number.isFinite(id) ? id : 0;
  if (!nid || lib.icons.some((i) => i.id === nid)) {
    nid = Math.max(0, ...lib.icons.map((i) => i.id)) + 1;
  }
  lib.icons.push({ id: nid, url });
  return nid;
}

export function withIcon(lib: IconLibrary, url: string): IconLibrary {
  if (!isIconUrl(url) || lib.icons.some((i) => i.url === url)) return lib;
  const next = { ...lib, icons: [...lib.icons] };
  addIcon(next, url);
  return next;
}

export function withoutIcon(lib: IconLibrary, id: number): IconLibrary {
  return { ...lib, icons: lib.icons.filter((i) => i.id !== id) };
}

/** first start: the icons already used by methods and links join the library */
export function seedLibrary(lib: IconLibrary, used: Array<string | undefined>): IconLibrary {
  if (lib.seeded) return lib;
  const next: IconLibrary = { ...lib, icons: [...lib.icons], seeded: true };
  for (const u of used) if (isIconUrl(u)) addIcon(next, u);
  return next;
}

// ---- shared state ----
function load(): IconLibrary {
  const { value, raw, failed } = readJson(ICON_LIB_KEY);
  if (!failed && raw != null) {
    const lib = normalizeLibrary(value);
    if (lib) return lib;
    setAside(ICON_LIB_KEY, raw);
  }
  return emptyLibrary();
}

export const iconLibrary = shallowRef<IconLibrary>(load());
let fromStorage = false;
watch(iconLibrary, (lib) => {
  if (fromStorage) {
    fromStorage = false;
    return;
  }
  writeItem(ICON_LIB_KEY, JSON.stringify(lib));
});
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== ICON_LIB_KEY) return;
    fromStorage = true;
    iconLibrary.value = load();
  });
}

export function rememberIcon(url: string | null | undefined) {
  if (url) iconLibrary.value = withIcon(iconLibrary.value, url);
}
export function forgetIcon(id: number) {
  iconLibrary.value = withoutIcon(iconLibrary.value, id);
}
export function seedIcons(used: Array<string | undefined>) {
  const next = seedLibrary(iconLibrary.value, used);
  if (next !== iconLibrary.value) iconLibrary.value = next;
}
