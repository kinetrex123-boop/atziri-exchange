<template>
  <!-- Atziri Exchange: the Shift + Space page alone, in its own window -->
  <div class="atz-hub-window" :style="{ '--atz-x': '0vw', '--atz-y': '0vh' }">
    <MarketPrices v-show="!settingsOpen" :visible="visible && !settingsOpen" />
    <!-- Settings open here too (the in-game overlay is behind the game) -->
    <WidgetSettings v-if="settingsWidget" v-show="settingsOpen" :config="settingsWidget" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, provide, readonly, shallowRef } from "vue";
import MarketPrices from "./MarketPrices.vue";
import WidgetSettings from "../settings/SettingsWindow.vue";
import { usePoeninja } from "@/web/background/Prices";
import { useLeagues } from "@/web/background/Leagues";
import { Host } from "@/web/background/IPC";
import { parseClipboard } from "@/parser";
import { openPoedb } from "@/web/item-check/hotkeyable-actions";
import { AppConfig, saveConfig, pushHostConfig } from "@/web/Config";
import type { WidgetManager } from "./interfaces";

document.title = "Atziri Exchange";
// same start-up as the overlay: league list, then poe.ninja prices
usePoeninja();
useLeagues().load();
// PoEDB shortcut while detached: the page opens here, the overlay stays closed
Host.onEvent("MAIN->CLIENT::item-text", (e) => {
  if (e.target !== "open-poedb") return;
  const parsed = parseClipboard(e.clipboard);
  if (parsed.isOk()) openPoedb(parsed.value);
});
// refresh prices only while the window is shown
const visible = shallowRef(!document.hidden);
document.addEventListener("visibilitychange", () => {
  visible.value = !document.hidden;
});

// ---- Settings in this window: a small widget manager for the settings page
// (the overlay has the full one). Saved like the overlay does, so the overlay
// gets the new config (config-changed) and the hotkeys follow (host config).
const widgets = computed(() => AppConfig().widgets);
const settingsWidget = computed(() => widgets.value.find((w) => w.wmType === "settings"));
const settingsOpen = computed(() => settingsWidget.value?.wmWants === "show");
const size = shallowRef({ width: window.innerWidth, height: window.innerHeight });
window.addEventListener("resize", () => {
  size.value = { width: window.innerWidth, height: window.innerHeight };
});
const find = (wmId: number) => AppConfig().widgets.find((w) => w.wmId === wmId);
const wm: WidgetManager = {
  poePanelWidth: computed(() => 0),
  size: readonly(size) as WidgetManager["size"],
  active: shallowRef(true),
  widgets,
  show(wmId) {
    const w = find(wmId);
    if (w) w.wmWants = "show";
  },
  hide(wmId) {
    const w = find(wmId);
    if (!w) return;
    w.wmWants = "hide";
    if (w.wmType === "settings") {
      // back to the page; saved once the settings are no longer shown
      nextTick(() => {
        saveConfig();
        pushHostConfig();
      });
    }
  },
  remove() {},
  bringToTop() {},
  create() {},
  setFlag(wmId, flag, state) {
    const w = find(wmId);
    if (!w) return;
    const has = w.wmFlags.includes(flag);
    if (state && !has) w.wmFlags.push(flag);
    if (!state && has) w.wmFlags = w.wmFlags.filter((f) => f !== flag);
  },
};
provide<WidgetManager>("wm", wm);
</script>

<style lang="postcss">
.atz-hub-window {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background:
    linear-gradient(
      180deg,
      rgb(var(--c-gray-900) / 0.55) 0%,
      rgb(var(--c-gray-900) / 0.82) 100%
    ),
    var(--atz-hub-bg, url("/images/atziri-bg.jpg")) center / cover no-repeat;
  background-color: rgb(var(--c-gray-900));
}
</style>
