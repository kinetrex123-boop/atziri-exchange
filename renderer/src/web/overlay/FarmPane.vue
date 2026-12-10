<template>
  <!-- Atziri Exchange: farming journal (Farm tab of Shift + Space) -->
  <div class="ar-body fm">
    <div class="fm-wrap">
      <!-- session, timer, help -->
      <div class="fm-head">
        <FarmViewSwitch />
        <select
          class="ar-search fm-select"
          :value="sess.id"
          @change="selectSession(Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="s in farm.sessions" :key="s.id" :value="s.id">
            {{ s.title }}
          </option>
        </select>
        <button type="button" class="fm-btn" @click="newSessionPrompt">
          + {{ tr("Session", "Session") }}
        </button>
        <template v-if="renaming">
          <input
            v-model="renameText"
            class="ar-search fm-rename"
            @keydown.enter="doRename"
            @keydown.esc="renaming = false"
          />
          <button type="button" class="fm-btn" @click="doRename">OK</button>
        </template>
        <button v-else type="button" class="fm-btn" @click="startRename">
          <i class="fas fa-pen"></i> {{ tr("Renommer", "Rename") }}
        </button>
        <button
          type="button"
          class="fm-btn fm-danger"
          :title="tr('Supprimer cette session', 'Delete this session')"
          @click="confirmDelete"
        >
          <i class="fas fa-trash"></i>
        </button>
        <span class="fm-sp"></span>
        <button
          type="button"
          class="fm-btn fm-next"
          :title="nextTitle"
          @click="nextRun"
        >
          <i class="fas fa-forward"></i> {{ tr("Run suivante", "Next run") }}
        </button>
        <span class="fm-sp"></span>
        <!-- Divines auto: Ctrl + T prices the loot, map divines = sum -->
        <span class="fm-cap">{{ tr("Divines auto", "Auto divines") }}</span>
        <button
          type="button"
          class="fm-clock"
          :class="{ on: farm.autoDivines }"
          :title="
            farm.autoDivines
              ? tr(
                  'Divines auto activé : Ctrl + T ajoute le loot avec son prix (poe.ninja, sinon recherche trade comme Ctrl + D) et la case Divines de la map = somme des loots (clic pour couper)',
                  'Auto divines on: Ctrl + T adds the loot with its price (poe.ninja, else a trade search like Ctrl + D) and the map Divines box = sum of the loots (click to turn off)',
                )
              : tr('Divines auto coupé : Ctrl + T ajoute le loot sans prix (clic pour activer)', 'Auto divines off: Ctrl + T adds the loot without price (click to turn on)')
          "
          @click="setAutoDivines(!farm.autoDivines)"
        >
          <img src="/images/divine.png" alt="" class="fm-divico" />
        </button>
        <span class="fm-cap">{{ tr("Chrono auto", "Auto timer") }}</span>
        <button
          type="button"
          class="fm-clock"
          :class="{ on: farm.autoTimer }"
          :title="
            farm.autoTimer
              ? tr(
                  'Chrono auto activé : compte seulement le temps passé dans les maps (clic pour couper)',
                  'Auto timer on: counts only the time spent inside maps (click to turn off)',
                )
              : tr('Chrono auto coupé (clic pour activer)', 'Auto timer off (click to turn on)')
          "
          @click="setAutoTimer(!farm.autoTimer)"
        >
          <i class="fas fa-stopwatch"></i>
        </button>
        <span
          class="fm-chrono"
          :title="tr('Temps total passé dans les maps', 'Total time spent inside maps')"
          >{{ clock(t.elapsed) }}</span
        >
        <button type="button" class="fm-btn" @click="toggleTimer">
          <i :class="running ? 'fas fa-pause' : 'fas fa-play'"></i>
          {{ running ? tr("Pause", "Pause") : tr("Démarrer", "Start") }}
        </button>
        <button
          type="button"
          class="fm-btn"
          :title="tr('Remettre à zéro le temps de toutes les maps', 'Reset the time of all maps')"
          @click="confirmReset"
        >
          <i class="fas fa-undo"></i>
        </button>
        <span class="fm-help" tabindex="0">
          ?
          <span class="fm-tip">
            <b>{{ tr("Journal de farm", "Farm journal") }}</b>
            <template v-if="isFr">
              <br />1. Indique tes divines investies (waystones, tablettes…).
              <br />2. Lance une map : avec le chrono auto ⏱, sa ligne compte le temps passé dans la map (pas au repaire) et prend son nom.
              <br />3. Survole un loot en jeu et fais <b>{{ lootKey }}</b> : il s'ajoute aux loots de la map en cours.
              <br />4. Tape les divines gagnées, puis <b>Run suivante</b> (ou <b>{{ nextKey || "—" }}</b> en jeu) pour passer à la ligne suivante. Sans divines tapées, la map compte 0.
              <br />« + Ajouter » crée d'autres maps, « Exporter » ouvre le tableau dans Excel.
            </template>
            <template v-else>
              <br />1. Enter the divines you invested (waystones, tablets…).
              <br />2. Run a map: with the auto timer ⏱ its line counts the time spent inside the map (not in the hideout) and takes its name.
              <br />3. Hover a loot in game and press <b>{{ lootKey }}</b>: it is added to the current map.
              <br />4. Type the divines gained, then <b>Next run</b> (or <b>{{ nextKey || "—" }}</b> in game) to move to the next line. No divines typed: the map counts 0.
              <br />"+ Add" creates more maps, "Export" opens the table in Excel.
            </template>
          </span>
        </span>
      </div>

      <!-- results -->
      <div class="fm-kpis">
        <div class="fm-kpi fm-kpi-main">
          <span class="fm-cap">{{ tr("Profit total", "Total profit") }}</span>
          <b :class="t.profit >= 0 ? 'fm-ok' : 'fm-bad'">
            {{ signed(t.profit) }}
            <img src="/images/divine.png" class="fm-div" />
          </b>
          <span class="fm-muted">
            {{ num(t.gained) }} {{ tr("gagnées", "gained") }} − {{ num(sess.invested) }}
            {{ tr("investies", "invested") }}
          </span>
        </div>
        <div class="fm-kpi">
          <span class="fm-cap">{{ tr("Divines investies", "Divines invested") }}</span>
          <input
            type="text"
            inputmode="decimal"
            class="ar-search fm-num fm-invest"
            :value="shown('invest', sess.invested ? num(sess.invested) : '')"
            placeholder="0"
            @focus="startEdit('invest', $event)"
            @input="typed('invest', $event, (v) => setInvested(parseNum(v) ?? 0))"
            @blur="endEdit"
            @keydown.enter="($event.target as HTMLInputElement).blur()"
          />
        </div>
        <div class="fm-kpi">
          <span class="fm-cap">{{ tr("Temps en map", "Time in maps") }}</span>
          <b :title="tr('Total du temps passé dans les maps de la session', 'Total time spent inside the maps of the session')">{{ clock(t.elapsed) }}</b>
          <span
            v-if="t.perHour != null"
            class="fm-muted"
            :title="tr('Profit net par heure passée dans les maps (investissement des maps jouées déduit, temps au repaire non compté)', 'Net profit per hour spent inside maps (investment of the maps played taken off, hideout time not counted)')"
            >{{ signed(t.perHour) }} {{ tr("div/h net", "div/h net") }}</span
          >
        </div>
        <div class="fm-kpi">
          <span class="fm-cap">{{ tr("Investi / map", "Invested / map") }}</span>
          <b :title="tr('Divines investies réparties sur toutes les maps de la session', 'Divines invested spread over all the maps of the session')">{{ t.investedPerMap == null ? "—" : num(t.investedPerMap) }}</b>
        </div>
        <div class="fm-kpi">
          <span class="fm-cap">{{ tr("Profit moyen / map", "Avg profit / map") }}</span>
          <b
            :class="(t.profitPerMap ?? 0) >= 0 ? 'fm-ok' : 'fm-bad'"
            >{{ t.profitPerMap == null ? "—" : signed(t.profitPerMap) }}</b
          >
        </div>
      </div>

      <!-- maps -->
      <div class="fm-table">
        <div class="fm-row fm-row-head">
          <span>#</span>
          <span>{{ tr("Map", "Map") }}</span>
          <span>{{ tr("Temps", "Time") }}</span>
          <span>{{ tr("Divines", "Divines") }}</span>
          <span
            >{{ tr("Loots", "Loots") }}
            <em
              >·
              {{
                tr(
                  `${lootKey} sur un objet pour l'ajouter à la map en cours`,
                  `${lootKey} on an item adds it to the current map`,
                )
              }}</em
            ></span
          >
          <span></span>
        </div>
        <div class="fm-list">
          <div
            v-for="(m, i) in sess.maps"
            :key="m.id"
            class="fm-row"
            :class="{ 'fm-cur': m.id === waitingId, 'fm-focus': m.id === focusedId }"
            :data-map-id="m.id"
          >
            <span class="fm-muted">{{ i + 1 }}</span>
            <span class="fm-name">
              <input
                class="fm-cell"
                :value="shown(`name-${m.id}`, m.name)"
                :placeholder="m.id === waitingId ? tr('en attente', 'waiting') : ''"
                @focus="startEdit(`name-${m.id}`, $event)"
                @input="draft = ($event.target as HTMLInputElement).value"
                @change="setMapName(m.id, ($event.target as HTMLInputElement).value)"
                @blur="endEdit"
              />
              <span v-if="m.enteredAt" class="fm-tag">{{ tr("en cours", "running") }}</span>
            </span>
            <!-- Atziri Exchange: time of a map, can be corrected by hand (minutes) -->
            <input
              v-if="editingTime === m.id"
              class="ar-search fm-num fm-time-edit"
              inputmode="decimal"
              :value="Math.round(mapTime(m, now) / 600) / 100"
              :title="tr('Minutes (Entrée pour valider)', 'Minutes (Enter to confirm)')"
              @change="onTime(m.id, ($event.target as HTMLInputElement).value)"
              @blur="editingTime = null"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
              @keydown.esc="editingTime = null"
            />
            <span
              v-else
              class="fm-mono fm-time"
              :class="{ 'fm-acc': m.enteredAt }"
              :title="tr('Clic pour corriger le temps de cette map', 'Click to correct the time of this map')"
              @click="editingTime = m.id"
              >{{ mapTime(m, now) ? clock(mapTime(m, now)) : "—" }}</span
            >
            <span>
              <input
                type="text"
                inputmode="decimal"
                class="ar-search fm-num"
                :class="{ 'fm-wait': m.id === waitingId }"
                :value="shown(`div-${m.id}`, m.divines == null ? '' : num(m.divines))"
                @focus="startEdit(`div-${m.id}`, $event)"
                @input="typed(`div-${m.id}`, $event, (v) => onDivines(m.id, v))"
                @blur="endEdit"
                @keydown.enter="($event.target as HTMLInputElement).blur()"
              />
              <button
                v-if="farm.autoDivines && m.divinesManual"
                type="button"
                class="fm-reauto"
                :title="tr('Valeur tapée à la main : revenir à la somme des loots', 'Typed by hand: back to the sum of the loots')"
                @click="resetAutoDivines(m.id)"
              >
                <i class="fas fa-undo"></i>
              </button>
            </span>
            <span class="fm-loots">
              <textarea
                v-if="openLoots === m.id"
                class="ar-search fm-loot-edit"
                :value="shown(`loots-${m.id}`, m.loots.join('\n'))"
                rows="5"
                @focus="startEdit(`loots-${m.id}`, $event)"
                @input="draft = ($event.target as HTMLTextAreaElement).value"
                @blur="endEdit"
                @change="setMapLoots(m.id, ($event.target as HTMLTextAreaElement).value)"
                @keydown.esc="openLoots = null"
              ></textarea>
              <span
                v-else
                class="fm-loot-short"
                :title="tr('Clic pour tout voir et modifier', 'Click to see and edit all')"
                @click="openLoots = m.id"
                >{{ m.loots.length ? lootPreview(m.loots) : "—" }}<em
                  v-if="m.loots.length > 3"
                  >+{{ m.loots.length - 3 }} ▾</em
                ></span
              >
              <em
                v-if="openLoots === m.id"
                class="fm-fold"
                @click="openLoots = null"
                >{{ tr("replier", "fold") }} ▴</em
              >
            </span>
            <button
              type="button"
              class="fm-x"
              :title="tr('Supprimer cette map', 'Delete this map')"
              @click="removeMap(m.id)"
            >
              <i class="fas fa-times"></i>
            </button>
          </div>
        </div>
      </div>

      <div class="fm-foot">
        <button type="button" class="fm-btn" @click="addMaps(addCount)">
          + {{ tr("Ajouter", "Add") }}
        </button>
        <input
          v-model.number="addCount"
          type="number"
          min="1"
          max="50"
          class="ar-search fm-num fm-count"
        />
        <span class="fm-muted">maps</span>
        <span class="fm-sp"></span>
        <button type="button" class="fm-btn" @click="exportCsv(sess)">
          <i class="fas fa-file-excel"></i> {{ tr("Exporter vers Excel", "Export to Excel") }}
        </button>
      </div>
    </div>
    <!-- second "Run suivante": outside the scrolling list, so it never moves
         (bottom right, above the "+ Ajouter / Exporter" bar, left of the ✕) -->
    <button
      type="button"
      class="fm-btn fm-next fm-float"
      :title="nextTitle"
      @mousedown.prevent
      @click="nextRunFromFloat"
    >
      <i class="fas fa-forward"></i> {{ tr("Run suivante", "Next run") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { askConfirm } from "./atziri-confirm";
import { computed, shallowRef, watch, onMounted, onUnmounted, nextTick } from "vue";
import { hubTab, hubVisible, farmView, focusFarmMap } from "./atziri-hub";
import FarmViewSwitch from "./FarmViewSwitch.vue";
import { tr, isFrench } from "@/web/atziri-lang";
import { AppConfig } from "@/web/Config";
import type { ItemCheckWidget } from "@/web/item-check/widget";
import {
  farm,
  session as sess,
  totals,
  mapTime,
  waitingMapId,
  selectSession,
  addSession,
  renameSession,
  deleteSession,
  setInvested,
  addMaps,
  removeMap,
  setMapName,
  setMapDivines,
  setMapLoots,
  setMapTime,
  toggleTimer,
  resetTimer,
  nextRun,
  timerRunning,
  setAutoTimer,
  setAutoDivines,
  resetAutoDivines,
  exportCsv,
} from "./atziri-farm";

const isFr = computed(() => isFrench());
const now = shallowRef(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
// the clock is redrawn only while the Farm tab is on screen (times are kept
// as start dates, so nothing is lost meanwhile)
const farmShown = computed(
  () => hubVisible.value && hubTab.value === "farm" && farmView.value === "journal",
);
onMounted(() => {
  timer = setInterval(() => {
    if (farmShown.value) now.value = Date.now();
  }, 1000);
});
watch(farmShown, (shown) => {
  if (shown) now.value = Date.now();
});
onUnmounted(() => clearInterval(timer));

const t = computed(() => totals(sess.value, now.value));

// Farm > Stats: a best loot clicked opens its line here, highlighted a moment
const focusedId = shallowRef<number | null>(null);
watch(focusFarmMap, async (f) => {
  if (!f) return;
  focusedId.value = f.id;
  await nextTick();
  // scroll the run list only: scrollIntoView also moved the fixed top
  const row = document.querySelector<HTMLElement>(`.fm-row[data-map-id="${f.id}"]`);
  const list = row?.closest<HTMLElement>(".fm-list");
  if (row && list) {
    const top = row.offsetTop - list.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    list.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }
  setTimeout(() => {
    if (focusedId.value === f.id) focusedId.value = null;
  }, 2500);
});
const waitingId = computed(() => waitingMapId(sess.value));
const running = computed(() => timerRunning(sess.value));
const openLoots = shallowRef<number | null>(null);
const addCount = shallowRef(5);
const renaming = shallowRef(false);
const renameText = shallowRef("");

const lootKey = computed(() => {
  try {
    const w = AppConfig("item-check") as ItemCheckWidget | undefined;
    return w?.atziriFarmKey || "Ctrl + T";
  } catch {
    return "Ctrl + T";
  }
});
const nextKey = computed(() => {
  try {
    const w = AppConfig("item-check") as ItemCheckWidget | undefined;
    return w?.atziriFarmNextKey ?? "Ctrl + Alt + N";
  } catch {
    return "Ctrl + Alt + N";
  }
});
// floating button: the Divines box being typed in is left first (its value is
// already saved at each key), then the same action as the top button
function nextRunFromFloat() {
  const el = document.activeElement as HTMLElement | null;
  if (el && el.tagName === "INPUT") el.blur();
  nextRun();
}
const nextTitle = computed(() => {
  const base = tr(
    "Map terminée : la ligne suivante devient la run en cours (divines vides = 0)",
    "Map done: the next line becomes the current run (empty divines = 0)",
  );
  return nextKey.value ? `${base} · ${nextKey.value}` : base;
});

function num(n: number) {
  return (Math.round(n * 100) / 100).toLocaleString(isFr.value ? "fr-FR" : "en-GB");
}
function signed(n: number) {
  return (n > 0 ? "+" : "") + num(n);
}
function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
}
function lootPreview(loots: string[]) {
  // the kind tag ("[monnaie]", for Farm > Stats) is kept in the text, not shown here
  return loots
    .slice(0, 3)
    .map((l) => l.replace(/\s*\[(monnaie|unique|rare|fragment|autre)\]\s*$/, ""))
    .join(", ");
}

/** "3,5" or "3.5" -> 3.5 ; empty or not a number -> null */
function parseNum(raw: string): number | null {
  const s = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (s === "") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

// Number boxes: saved while typing (short delay), and the typed text is kept
// as is until the box is left (so "3," is not turned into "3" mid-typing)
const editing = shallowRef<string | null>(null);
const draft = shallowRef("");
let pending: (() => void) | null = null;
let pendingKey = "";
let pendingTimer: ReturnType<typeof setTimeout> | undefined;

function shown(key: string, formatted: string) {
  return editing.value === key ? draft.value : formatted;
}
function startEdit(key: string, e: Event) {
  editing.value = key;
  draft.value = (e.target as HTMLInputElement).value;
}
function flush() {
  clearTimeout(pendingTimer);
  const fn = pending;
  pending = null;
  if (fn) fn();
}
function typed(key: string, e: Event, commit: (v: string) => void) {
  const v = (e.target as HTMLInputElement).value;
  // another box still waiting to be saved: save it first
  if (pending && pendingKey !== key) flush();
  pendingKey = key;
  editing.value = key;
  draft.value = v;
  pending = () => commit(v);
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(flush, 300);
}
function endEdit() {
  flush();
  editing.value = null;
}

// map whose time is being corrected by hand
const editingTime = shallowRef<number | null>(null);
function onTime(id: number, raw: string) {
  const v = parseNum(raw);
  if (v != null && v >= 0) setMapTime(id, v);
  editingTime.value = null;
}

function onDivines(id: number, raw: string) {
  setMapDivines(id, parseNum(raw));
}

function newSessionPrompt() {
  addSession(`${tr("Session", "Session")} ${farm.value.sessions.length + 1}`);
  startRename();
}
function startRename() {
  renameText.value = sess.value.title;
  renaming.value = true;
}
function doRename() {
  renameSession(renameText.value);
  renaming.value = false;
}
async function confirmReset() {
  if (
    await askConfirm(
      tr(
        "Remettre à zéro le temps de toutes les maps de cette session ?",
        "Reset the time of all the maps of this session?",
      ),
    )
  ) {
    resetTimer();
  }
}
async function confirmDelete() {
  if (
    await askConfirm(
      tr(
        `Supprimer la session « ${sess.value.title} » ?`,
        `Delete the session "${sess.value.title}"?`,
      ),
    )
  ) {
    deleteSession();
  }
}
</script>

<style lang="postcss">
.fm-time {
  cursor: pointer;
}
.fm-time-edit {
  width: 4.5rem;
}
.fm {
  overflow: auto;
}
.fm-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-self: flex-start;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: rgb(var(--c-gray-900) / 0.88);
}
.fm-head,
.fm-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fm-sp {
  flex: 1;
}
.fm-select {
  width: auto !important;
  min-width: 12rem;
}
.fm-rename {
  width: 12rem !important;
}
.fm-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--line);
  border-radius: 5px;
  padding: 4px 10px;
  background: var(--surface);
  color: var(--fg);
  font-size: 0.85rem;
}
.fm-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}
.fm-danger:hover {
  border-color: #d9584a;
  color: #d9584a;
}
.fm .fm-next {
  border-color: var(--accent);
  color: var(--accent);
}
.fm-cap {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
}
.fm-clock {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--line);
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.fm-clock.on {
  border-color: var(--accent);
  color: var(--accent);
  background: rgb(var(--c-blue-900) / 0.6);
}
.fm-chrono {
  font: 600 1.35rem "IBM Plex Mono", ui-monospace, Consolas, monospace;
  color: var(--fg);
}
.fm-help {
  position: relative;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid var(--muted);
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: help;
}
.fm-help:hover,
.fm-help:focus {
  border-color: var(--accent);
  color: var(--accent);
}
.fm-tip {
  display: none;
  position: absolute;
  right: 0;
  top: 26px;
  z-index: 20;
  width: 22rem;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--bg);
  padding: 8px 10px;
  font-size: 0.8rem;
  font-weight: 400;
  line-height: 1.5;
  color: var(--fg);
  text-align: left;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.6);
}
.fm-help:hover .fm-tip,
.fm-help:focus .fm-tip {
  display: block;
}
.fm-kpis {
  display: grid;
  grid-template-columns: 1.4fr repeat(4, 1fr);
  gap: 10px;
}
.fm-kpi {
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 8px 10px;
  background: var(--surface);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fm-kpi b {
  font: 600 1.2rem "IBM Plex Mono", ui-monospace, Consolas, monospace;
  color: var(--fg);
}
.fm-kpi-main {
  border-color: var(--accent);
}
.fm-kpi-main b {
  font-size: 1.6rem;
  display: flex;
  align-items: center;
  gap: 6px;
}
.fm-div {
  width: 1.3rem;
  height: 1.3rem;
}
.fm-ok {
  color: #9cc46f !important;
}
.fm-bad {
  color: #d9584a !important;
}
.fm-acc {
  color: var(--accent);
}
.fm-muted {
  color: var(--muted);
  font-size: 0.8rem;
}
.fm-mono {
  font-family: "IBM Plex Mono", ui-monospace, Consolas, monospace;
}
.fm-num {
  width: 5.5rem !important;
  text-align: right;
  font-family: "IBM Plex Mono", ui-monospace, Consolas, monospace;
}
.fm-invest {
  margin-top: 2px;
}
.fm-count {
  width: 3.5rem !important;
  text-align: center;
}
.fm-wait {
  border-color: var(--accent) !important;
}
.fm-table {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.fm-row {
  display: grid;
  grid-template-columns: 2rem 14rem 5rem 6.5rem 1fr 1.6rem;
  gap: 8px;
  align-items: start;
  padding: 5px 6px;
  border-bottom: 1px solid var(--line);
}
.fm-row-head {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--muted);
}
.fm-row-head em {
  text-transform: none;
  letter-spacing: 0;
  font-style: normal;
}
.fm-cur {
  background: rgb(var(--c-blue-400) / 0.08);
  box-shadow: inset 3px 0 var(--accent);
}
.fm-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.fm-cell {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 1px 4px;
  color: var(--fg);
}
.fm-cell:hover,
.fm-cell:focus {
  border-color: var(--line);
  background: var(--bg);
}
.fm-tag {
  flex: none;
  font-size: 0.65rem;
  border: 1px solid var(--accent);
  border-radius: 3px;
  padding: 0 5px;
  color: var(--accent);
}
.fm-loots {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fm-loot-short {
  color: var(--muted);
  font-size: 0.85rem;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fm-loot-short em,
.fm-fold {
  color: var(--accent);
  font-style: normal;
  font-size: 0.75rem;
  margin-left: 6px;
  cursor: pointer;
}
.fm-fold {
  align-self: flex-end;
}
.fm-loot-edit {
  width: 100% !important;
  border-color: var(--accent) !important;
  resize: vertical;
  font-size: 0.85rem;
}
.fm-x {
  color: var(--muted);
  opacity: 0.5;
}
.fm-x:hover {
  color: #d9584a;
  opacity: 1;
}
/* the list scrolls inside .fm-wrap, the floating button stays put */
.fm {
  position: relative;
  overflow: hidden;
  overflow: clip; /* not scrollable at all: focus/scroll can't shift it */
}
.fm > .fm-wrap {
  min-height: 0;
  max-height: 100%;
  overflow-y: auto;
  padding-right: 4px;
}
/* in the height-limited box, the parts keep their size (no squeezed table) */
.fm > .fm-wrap > * {
  flex-shrink: 0;
}
.fm > .fm-btn.fm-float {
  position: absolute;
  right: 3.6rem;
  bottom: 5rem;
  z-index: 5;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.65);
  background: rgb(var(--c-gray-900) / 0.96);
}
/* fixed top (bar, cards, column titles): only the list of runs scrolls */
.fm > .fm-wrap {
  overflow: hidden;
  overflow: clip; /* hidden still lets the browser scroll it (focus, find): clip never */
}
.fm-chrono {
  font-variant-numeric: tabular-nums;
}
.fm > .fm-wrap > .fm-table {
  flex: 1 1 auto;
  min-height: 0;
}
.fm > .fm-wrap .fm-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 3.2rem; /* room under the last run for the floating button */
}
.fm-divico {
  flex: none;
  display: block;
  width: 18px !important;
  min-width: 18px;
  max-width: none !important;
  height: 18px;
  object-fit: contain;
}
/* labels and round buttons of the bar never squeeze or overlap */
.fm-head .fm-cap {
  flex: none;
  white-space: nowrap;
}
.fm-head .fm-clock {
  flex: none;
}
.fm-head .fm-clock + .fm-cap {
  margin-left: 6px;
}
.fm-clock:not(.on) .fm-divico {
  opacity: 0.45;
  filter: grayscale(1);
}
.fm-reauto {
  margin-left: 4px;
  font-size: 11px;
  color: var(--muted);
}
.fm-reauto:hover {
  color: var(--accent);
}
.fm-row.fm-focus {
  outline: 1px solid var(--accent);
  background: rgb(216 162 79 / 0.14);
}
</style>
