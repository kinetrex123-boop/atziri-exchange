<template>
  <div
    id="overlay-window"
    class="overflow-hidden relative w-full h-full"
    :style="{
      '--game-panel': poePanelWidth.toFixed(4) + 'px',
      '--atz-x': frameInset.x.toFixed(2) + 'vw',
      '--atz-y': frameInset.y.toFixed(2) + 'vh',
    }"
  >
    <!-- <div style="border: 4px solid red; top: 0; left: 0; height: 100%; width: 100%; position: absolute;"></div> -->
    <div
      style="top: 0; left: 0; height: 100%; width: 100%; position: absolute"
      :style="{ background: atziriFrame ? undefined : overlayBackground }"
      @click="handleBackgroundClick"
    >
      <!-- Atziri theme: framed artwork panel instead of a full-screen tint -->
      <div v-if="atziriFrame" class="atziri-frame">
        <!-- Atziri: frame ornament and ambient effects (3 per style) picked in Atziri réglage -->
        <div class="atz-ambient atz-ambient--1"><i v-for="k in 12" :key="k"></i></div>
        <div class="atz-ambient atz-ambient--2"><i v-for="k in 12" :key="k"></i></div>
        <div class="atz-ambient atz-ambient--3"><i v-for="k in 12" :key="k"></i></div>
        <div class="atz-orn"></div>
      </div>
    </div>
    <!-- v-show keeps the hub (and its web pages) alive between openings -->
    <MarketPrices
      v-show="atziriFrame && !settingsOpen"
      :visible="atziriFrame && !settingsOpen"
    />
    <!-- Atziri theme: drag this corner to resize the frame (stays centered) -->
    <div
      v-if="atziriFrame"
      class="atziri-resize"
      title="Redimensionner"
      @mousedown.stop.prevent="startFrameResize"
      @click.stop
      @dblclick.stop="resetFrameSize"
    ></div>
    <template v-for="widget of widgets" :key="widget.wmId">
      <component
        v-if="!removedWidgetTypes.includes(widget.wmType)"
        v-show="isVisible(widget.wmId)"
        :config="widget"
        :id="`widget-${widget.wmId}`"
        :is="registry.getWidgetComponent(widget.wmType)"
      />
    </template>
    <pre
      v-if="showLogs"
      class="widget-default-style p-4 mx-auto mt-6 overflow-hidden"
      style="
        max-width: 38rem;
        z-index: 999;
        position: absolute;
        left: 0;
        right: 0;
      "
      >{{ logs }}</pre
    >
    <loading-animation />
    <PobComparePanel />
    <!-- Rune Rewards: prices next to the rewards read on screen -->
    <RuneBadges v-if="!active && !hideUI" />
    <WellRevealBadges v-if="!active && !hideUI" />
    <RitualPanel v-if="!active && !hideUI" />
    <!-- Suivi craft: counter of the armed currency, while playing -->
    <CraftMini v-if="!active && !hideUI" />
    <!-- Economy favorites: price alert banner, while playing -->
    <PriceAlertToast v-if="!active && !hideUI" />
    <div
      v-if="showEditingNotification"
      class="widget-default-style p-6 bg-blue-600 mx-auto text-center text-base mt-6"
      style="
        min-width: 30rem;
        z-index: 998;
        width: fit-content;
        position: absolute;
        left: 0;
        right: 0;
      "
    >
      <i18n-t keypath="reopen_settings">
        <span class="bg-blue-800 rounded px-1">{{ overlayKey }}</span>
      </i18n-t>
    </div>
    <!-- <template v-if="isDev">
      <dev-widget text="DEV" />
    </template> -->
    <!-- <div v-show="!gameFocused && !active">
      <div style="right: 24px; bottom: 24px; position: absolute;" class="bg-red-500 p-2 rounded">Game window is not active</div>
    </div> -->
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  provide,
  shallowRef,
  watch,
  readonly,
  computed,
  onMounted,
  nextTick,
} from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";
import { Widget, WidgetManager } from "./interfaces";
import { registry } from "./widget-registry.js";
import { AppConfig, saveConfig, pushHostConfig } from "@/web/Config";
import LoadingAnimation from "./LoadingAnimation.vue";
// ---
import { usePoeninja } from "@/web/background/Prices";
import { ATZIRI_REMOVED_WIDGET_TYPES } from "./atziri-removed-widgets";
import { useLeagues } from "@/web/background/Leagues";
import { useClientLog } from "@/web/client-log/client-log";
import DevWidget from "./DevWidget.vue";
import MarketPrices from "./MarketPrices.vue";
import { initFarmCapture } from "./atziri-farm-capture";
import PobComparePanel from "./PobComparePanel.vue";
import CraftMini from "./CraftMini.vue";
import RuneBadges from "./RuneBadges.vue";
import WellRevealBadges from "./WellRevealBadges.vue";
import RitualPanel from "./RitualPanel.vue";
import { initRitual, ritual } from "./atziri-ritual";
import PriceAlertToast from "./PriceAlertToast.vue";
import { initWellReveal, wellReveal, hideWellReveal } from "./atziri-well-reveal";
import { initCraftCapture, armedEntry } from "./atziri-craft";
import { initRuneRewards, runeScan, hideRuneScan } from "./atziri-runes";
import {
  initPobCompare,
  pobCompareState,
  closePobCompare,
} from "./atziri-pob-compare";

type WMID = Widget["wmId"];

export default defineComponent({
  components: {
    LoadingAnimation,
    DevWidget,
    MarketPrices,
    PobComparePanel,
    CraftMini,
    RuneBadges,
    WellRevealBadges,
    RitualPanel,
    PriceAlertToast,
  },
  setup() {
    usePoeninja();
    useLeagues().load();
    const { handleLine } = useClientLog();
    // Atziri Exchange: Farm tab timer and loot hotkey (overlay only)
    initFarmCapture();
    initPobCompare();
    initCraftCapture();
    initRuneRewards();
    initWellReveal();
    initRitual();

    const active = shallowRef(!Host.isElectron);
    const gameFocused = shallowRef(false);
    const hideUI = shallowRef(false);
    const showEditingNotification = shallowRef(false);

    watch(active, (active) => {
      if (active) {
        showEditingNotification.value = false;
      }
    });

    const widgets = computed<Widget[]>({
      get() {
        return AppConfig().widgets;
      },
      set(value) {
        AppConfig().widgets = value;
      },
    });

    window.addEventListener("blur", () => {
      nextTick(() => {
        saveConfig();
      });
    });
    window.addEventListener("focus", () => {
      Host.sendEvent({
        name: "CLIENT->MAIN::used-recently",
        payload: { isOverlay: Host.isElectron },
      });
    });

    Host.onEvent("MAIN->CLIENT::config-changed", () => {
      const widget = topmostOrExclusiveWidget.value;
      if (widget.wmType === "settings") {
        hide(widget.wmId);
      }
    });

    Host.onEvent("MAIN->OVERLAY::focus-change", (state) => {
      active.value = state.overlay;
      if (!state.overlay) closePobCompare();
      if (state.overlay) {
        hideRuneScan();
        hideWellReveal();
      }
      gameFocused.value = state.game;

      if (active.value === false) {
        for (const w of widgets.value) {
          if (w.wmFlags.includes("hide-on-blur")) {
            hide(w.wmId);
          }
        }
      } else {
        for (const w of widgets.value) {
          if (w.wmFlags.includes("hide-on-focus")) {
            hide(w.wmId);
          }
        }
      }
    });
    Host.onEvent("MAIN->OVERLAY::visibility", (e) => {
      hideUI.value = !e.isVisible;
    });

    const lineQueue: string[] = [];
    let processing = false;
    Host.onEvent("MAIN->CLIENT::game-log", (e) => {
      lineQueue.push(...e.lines);
      processQueue();
    });
    function processQueue() {
      if (processing) return;
      processing = true;
      while (lineQueue.length) {
        handleLine(lineQueue.shift()!);
      }
      processing = false;
    }

    onMounted(() => {
      nextTick(() => {
        Host.sendEvent({
          name: "CLIENT->MAIN::used-recently",
          payload: { isOverlay: Host.isElectron },
        });
        pushHostConfig();
      });
    });

    const size = (() => {
      const size = shallowRef({
        width: window.innerWidth,
        height: window.innerHeight,
      });
      window.addEventListener("resize", () => {
        size.value = {
          width: window.innerWidth,
          height: window.innerHeight,
        };
      });
      return readonly(size);
    })();

    function show(wmId: WMID) {
      bringToTop(wmId);
      const topmostWidget = topmostOrExclusiveWidget.value;
      if (topmostWidget.wmZorder === "exclusive") {
        hide(topmostWidget.wmId);
      }
      widgets.value.find((_) => _.wmId === wmId)!.wmWants = "show";
    }

    function hide(wmId: WMID) {
      widgets.value.find((_) => _.wmId === wmId)!.wmWants = "hide";
    }

    function remove(wmId: WMID) {
      widgets.value = widgets.value.filter((_) => _.wmId !== wmId);
    }

    function setFlag(
      wmId: WMID,
      flag: Widget["wmFlags"][number],
      state: boolean,
    ) {
      const widget = AppConfig().widgets.find((_) => _.wmId === wmId)!;
      const hasFlag = widget.wmFlags.includes(flag);
      if (state === false && hasFlag === true) {
        widget.wmFlags = widget.wmFlags.filter((_) => _ !== flag);
        return true;
      }
      if (state === true && hasFlag === false) {
        widget.wmFlags.push(flag);
        return true;
      }
      return false;
    }

    function bringToTop(wmId: WMID) {
      if (wmId === topmostWidget.value.wmId) return;

      const widget = AppConfig().widgets.find((_) => _.wmId === wmId)!;
      if (widget.wmZorder !== "exclusive") {
        widget.wmZorder = (topmostWidget.value.wmZorder as number) + 1;
      }
    }

    function create(wmType: Widget["wmType"]) {
      AppConfig().widgets.push({
        wmId: Math.max(0, ...AppConfig().widgets.map((_) => _.wmId)) + 1,
        wmType,
        wmTitle: "",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["uninitialized"],
      });
    }

    const visibilityState = computed(() => {
      let showExclusive = AppConfig().widgets.find(
        (w) => w.wmZorder === "exclusive" && w.wmWants === "show",
      );
      if (
        !active.value &&
        showExclusive &&
        showExclusive.wmFlags.includes("invisible-on-blur")
      ) {
        showExclusive = undefined;
      }

      return AppConfig().widgets.map((w) => ({
        wmId: w.wmId,
        isVisible: hideUI.value
          ? active.value &&
            w.wmWants === "show" &&
            w.wmFlags.includes("ignore-ui-visibility")
          : !active.value && w.wmFlags.includes("invisible-on-blur")
            ? false
            : showExclusive
              ? w === showExclusive
              : w.wmWants === "show",
      }));
    });

    const isOverlayVisible = computed(() => {
      if (!Host.isElectron) return true;
      if (active.value) return true;
      if (showEditingNotification.value) return true;
      if (AppConfig().logKeys) return true;
      if (armedEntry.value && !hideUI.value) return true;
      if (runeScan.value && !hideUI.value) return true;
      if (wellReveal.value && !hideUI.value) return true;
      if (ritual.value && !hideUI.value) return true;

      return visibilityState.value.some((w) => w.isVisible);
    });

    watch(
      isOverlayVisible,
      (curr, prev) => {
        if (curr === prev) return;

        Host.sendEvent({
          name: "OVERLAY->MAIN::render-state",
          payload: { shouldShow: curr },
        });
      },
      { immediate: true },
    );

    const topmostWidget = computed<Widget>(() => {
      // guaranteed to always exist because of the 'widget-menu'
      return AppConfig()
        .widgets.filter((w) => w.wmZorder !== "exclusive" && w.wmZorder != null)
        .sort((a, b) => (b.wmZorder as number) - (a.wmZorder as number))[0];
    });

    const topmostOrExclusiveWidget = computed<Widget>(() => {
      const showExclusive = AppConfig().widgets.find(
        (w) => w.wmZorder === "exclusive" && w.wmWants === "show",
      );

      return showExclusive || topmostWidget.value;
    });

    watch(
      topmostOrExclusiveWidget,
      (widget, wasWidget) => {
        // Atziri Exchange: no "press Shift + Space to continue editing" banner
        // (it stayed on screen in game when the settings were left open)
        showEditingNotification.value = false;
        // TODO: hack, should find a better way to save config
        if (
          wasWidget &&
          wasWidget.wmZorder === "exclusive" &&
          wasWidget.wmType !== "settings"
        ) {
          saveConfig();
        }
      },
      { immediate: false },
    );

    const poePanelWidth = computed(() => {
      if (!Host.isElectron) return 0;
      // sidebar is 986px at Wx1600H
      const ratio = 986 / 1600;
      return size.value.height * ratio;
    });

    provide<WidgetManager>("wm", {
      poePanelWidth,
      size,
      active,
      widgets: computed(() => AppConfig().widgets),
      show,
      hide,
      remove,
      bringToTop,
      create,
      setFlag,
    });

    function handleBackgroundClick() {
      if (AppConfig().overlayAlwaysClose) {
        Host.sendEvent({
          name: "OVERLAY->MAIN::focus-game",
          payload: undefined,
        });
      } else if (!Host.isElectron) {
        const widget = topmostOrExclusiveWidget.value;
        if (widget.wmZorder === "exclusive") {
          hide(widget.wmId);
        }
      } else if (AppConfig().overlayBackgroundClose) {
        Host.sendEvent({
          name: "OVERLAY->MAIN::focus-game",
          payload: undefined,
        });
      }
    }

    const overlayBackground = computed<string | undefined>(() => {
      if (!active.value) return undefined;
      return AppConfig().overlayBackground;
    });

    // Atziri theme: frame size, as insets from the screen edges (vw / vh),
    // remembered on this PC. Resized symmetrically so it stays centered.
    const FRAME_DEFAULT = { x: 10, y: 7 };
    const FRAME_KEY = "atziri-frame-inset";
    function loadFrameInset() {
      try {
        const v = JSON.parse(localStorage.getItem(FRAME_KEY) ?? "null");
        if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v;
      } catch {
        // ignore unreadable storage
      }
      return { ...FRAME_DEFAULT };
    }
    const frameInset = shallowRef<{ x: number; y: number }>(loadFrameInset());
    function saveFrameInset() {
      try {
        localStorage.setItem(FRAME_KEY, JSON.stringify(frameInset.value));
      } catch {
        // ignore unavailable storage
      }
    }
    function startFrameResize(e: MouseEvent) {
      const onMove = (ev: MouseEvent) => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        // the dragged corner is the bottom-right one
        const x = ((w - ev.clientX) / w) * 100;
        const y = ((h - ev.clientY) / h) * 100;
        frameInset.value = {
          x: Math.min(32, Math.max(0.5, x)),
          y: Math.min(28, Math.max(0.5, y)),
        };
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        saveFrameInset();
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      onMove(e);
    }
    function resetFrameSize() {
      frameInset.value = { ...FRAME_DEFAULT };
      saveFrameInset();
    }

    // Atziri theme: the Shift + Space page in a large frame, only for the
    // overlay itself, not while the price check window (Ctrl + D) is open.
    // It no longer depends on the background colour: "None" or a custom
    // colour used to hide the whole page, and its settings button (audit H1).
    const atziriFrame = computed<boolean>(() => {
      if (!active.value) return false;
      if (pobCompareState.value) return false; // Ctrl + B panel shown instead
      return !AppConfig().widgets.some(
        (w) => w.wmType === "price-check" && w.wmWants === "show",
      );
    });

    // Atziri Exchange: Shift + Space puts a detached page back into the overlay
    watch(atziriFrame, (open) => {
      if (!open) return;
      fetch("/atziri-hub/attach", { method: "POST" }).catch(() => {
        // dev mode: no main-process routes
      });
    });

    function isVisible(wmId: Widget["wmId"]): boolean {
      return visibilityState.value.find((_) => _.wmId === wmId)!.isVisible;
    }

    function sliceLastLines(text: string, numLines: number) {
      let lfIndex = text.length - 1;
      for (let i = 0; i < numLines; i++) {
        lfIndex = text.lastIndexOf("\n", lfIndex - 1);
        if (lfIndex === -1) return text;
      }
      return text.slice(lfIndex + 1);
    }

    const { t } = useI18n();

    return {
      t,
      poePanelWidth,
      overlayBackground,
      atziriFrame,
      frameInset,
      startFrameResize,
      resetFrameSize,
      settingsOpen: computed(() =>
        AppConfig().widgets.some(
          (w) => w.wmType === "settings" && w.wmWants === "show",
        ),
      ),
      removedWidgetTypes: ATZIRI_REMOVED_WIDGET_TYPES,
      widgets: computed(() => AppConfig().widgets),
      handleBackgroundClick,
      isVisible,
      overlayKey: computed(() => AppConfig().overlayKey),
      get showLogs() {
        return !active.value && AppConfig().logKeys;
      },
      logs: computed(() => sliceLastLines(Host.logs.value, 11)),
      showEditingNotification: computed(
        () => !active.value && showEditingNotification.value,
      ),
      registry,
      active,
      hideUI,
      isDev: import.meta.env.DEV,
    };
  },
});
</script>
