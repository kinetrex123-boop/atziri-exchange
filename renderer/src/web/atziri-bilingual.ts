// Atziri Exchange: mode « FR + EN ».
// Game in English (or item names in English), overlay in French:
// Ctrl + D reads the item with the game language data, the overlay stays
// in its own language (interface + mods), only the item name is shown in
// English (with the overlay language name below, as chosen).
import { ref, watch } from "vue";

export type BilingualNameStyle = "en" | "en-fr" | "fr-en";

const KEY_ON = "atziri-bilingual";
const KEY_STYLE = "atziri-bilingual-name";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore unavailable storage
  }
}

/** On by default: only "0" turns it off */
export const bilingualOn = ref(read(KEY_ON) !== "0");

const storedStyle = read(KEY_STYLE);
export const bilingualNameStyle = ref<BilingualNameStyle>(
  storedStyle === "en" || storedStyle === "fr-en" ? storedStyle : "en-fr",
);

watch(bilingualOn, (on) => write(KEY_ON, on ? "1" : "0"));
watch(bilingualNameStyle, (s) => write(KEY_STYLE, s));
