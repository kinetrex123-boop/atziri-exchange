<template>
  <!-- Atziri Exchange: Farm > Stats, profit curve of a session and comparison
       of all the sessions (computed from the journal, nothing to type) -->
  <div class="ar-body fm fst">
    <div class="fm-wrap">
      <div class="fm-head">
        <FarmViewSwitch />
        <select
          class="ar-search fm-select"
          :value="sess.id"
          @change="selectSession(Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="s in farm.sessions" :key="s.id" :value="s.id">{{ s.title }}</option>
        </select>
        <span class="fm-sp"></span>
        <span class="fm-cap">{{ tr("Runs jouées", "Runs played") }}</span>
        <b class="fm-mono">{{ curve.length }}</b>
        <span class="fm-cap">{{ tr("Profit", "Profit") }}</span>
        <!-- same figures as the table and the Journal -->
        <b class="fm-mono" :class="(curRow?.profit ?? 0) < 0 ? 'fm-bad' : 'fm-ok'">{{ curRow && curRow.maps ? signed(curRow.profit) : "—" }}</b>
        <span class="fm-cap" :title="tr('Divines par heure passée dans les maps', 'Divines per hour spent inside maps')">div/h {{ tr("en map", "in maps") }}</span>
        <b class="fm-mono">{{ curRow && curRow.perHour != null ? signed(curRow.perHour) : "—" }}</b>
        <span class="fm-cap" :title="realTitle">div/h {{ tr("réel", "real") }}</span>
        <b class="fm-mono">{{ real.perHour != null ? signed(real.perHour) : "—" }}</b>
      </div>

      <!-- top 3 sessions -->
      <div class="fst-card fst-podium">
        <span class="fm-cap">{{ tr("Top 3 des sessions les plus rentables", "Top 3 most profitable sessions") }}</span>
        <p v-if="!podium.length" class="fm-muted">
          {{ tr("Aucune session avec au moins 30 min de map pour l'instant.", "No session with at least 30 min of maps yet.") }}
        </p>
        <div v-else class="fst-podium-row">
          <button
            v-for="(p, i) in podium"
            :key="p.id"
            type="button"
            class="fst-medal"
            :class="{ cur: p.id === sess.id }"
            :style="{ '--medal': MEDALS[i] }"
            @click="selectSession(p.id)"
          >
            <span class="fst-rank"><i class="fas fa-medal"></i> {{ i + 1 }}</span>
            <b class="fst-medal-name">{{ p.title }}</b>
            <span class="fm-mono" :class="p.score < 0 ? 'fm-bad' : 'fm-ok'">{{ signed(p.score) }} div/h{{ p.realPerHour == null ? tr(" (en map)", " (in maps)") : "" }}</span>
            <span class="fm-muted">{{ tr("Profit", "Profit") }} {{ signed(p.profit) }} · {{ p.maps }} maps</span>
          </button>
        </div>
      </div>

      <!-- break-even, real time, best loots, gains by kind -->
      <div class="fst-grid">
        <div class="fst-card fst-mini">
          <span class="fm-cap">{{ tr("Seuil de rentabilité", "Break-even") }}</span>
          <template v-if="be.needed != null">
            <div class="fst-big">
              {{ tr("Il te faut", "You need") }} <b>{{ num(be.needed) }}</b> div / map
            </div>
            <div class="fm-muted">
              {{ tr("Gain moyen réel", "Real average gain") }} : <b>{{ num(be.average!) }}</b> div / map
              <span :class="be.gap! >= 0 ? 'fm-ok' : 'fm-bad'">({{ signed(be.gap!) }})</span>
            </div>
          </template>
          <p v-else class="fm-muted">—</p>
        </div>
        <div class="fst-card fst-mini">
          <span class="fm-cap">{{ tr("Temps réel", "Real time") }}</span>
          <template v-if="real.runs">
            <div class="fst-big">
              <b>{{ clock(real.wallMs) }}</b>
              <span class="fm-muted">· {{ tr("hors map", "outside maps") }} {{ pct(real.outsideShare) }}</span>
            </div>
            <div class="fm-muted">
              {{ tr("Pause au-delà de", "Pause beyond") }}
              <input v-model.number="pauseMin" type="number" min="1" max="240" class="ar-search fm-num fst-pause" />
              min
              <span v-if="real.partial"> · {{ tr(`sur ${real.runs} runs horodatées`, `over ${real.runs} timed runs`) }}</span>
            </div>
          </template>
          <p v-else class="fm-muted">{{ tr("— (runs jouées avant cette version : pas d'horaires)", "— (runs played before this version: no times)") }}</p>
        </div>
        <div class="fst-card fst-mini">
          <span class="fm-cap">{{ tr("Meilleurs loots", "Best loots") }}</span>
          <p v-if="!best.length" class="fm-muted">{{ tr("Aucun loot chiffré (Divines auto).", "No priced loot (Auto divines).") }}</p>
          <button v-for="(l, i) in best" :key="i" type="button" class="fst-loot" :title="tr('Ouvrir dans le Journal', 'Open in the Journal')" @click="openInJournal(l.mapId)">
            <span class="fst-loot-v">{{ num(l.value) }} div</span>
            <span class="fst-loot-n">{{ l.name }}</span>
            <span class="fm-muted fst-loot-m">#{{ l.line }}{{ l.mapName ? ` · ${l.mapName}` : "" }}{{ l.source ? ` · ${l.source}` : "" }}</span>
          </button>
        </div>
        <div class="fst-card fst-mini">
          <span class="fm-cap">{{ tr("Répartition des gains", "Gains by kind") }}</span>
          <p v-if="!parts.length" class="fm-muted">—</p>
          <template v-else>
            <div class="fst-bar">
              <span v-for="p in parts" :key="p.id" :style="{ width: `${p.share * 100}%`, background: typeOf(p.id).color }" :title="`${label(p.id)} : ${num(p.value)} div`"></span>
            </div>
            <div v-for="p in parts" :key="p.id" class="fst-part">
              <i :style="{ background: typeOf(p.id).color }"></i>
              <span>{{ label(p.id) }}</span>
              <span class="fm-mono">{{ pct(p.share) }} · {{ num(p.value) }} div</span>
            </div>
          </template>
        </div>
      </div>

      <!-- profit curve -->
      <div class="fst-card">
        <div class="fst-title">
          <span class="fm-cap">{{ tr("Profit cumulé, run après run", "Cumulative profit, run after run") }}</span>
          <span class="fm-muted fst-hint">{{ tr("investissement réparti sur les runs jouées · pointillés : gains sans l'investissement", "investment spread over the runs played · dotted: gains without the investment") }}</span>
        </div>
        <div ref="box" class="fst-chart" @mouseleave="hover = null">
          <p v-if="!curve.length" class="fm-muted fst-empty">
            {{ tr("Aucune run jouée dans cette session (les lignes « en attente » ne comptent pas).", "No run played in this session (waiting lines do not count).") }}
          </p>
          <svg v-else :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" class="fst-svg">
            <line :x1="PAD" :x2="W - PAD" :y1="layout.zeroY" :y2="layout.zeroY" class="fst-zero" />
            <path :d="layout.grossPath" class="fst-gross" />
            <path :d="layout.path" class="fst-line" />
            <circle
              v-for="(d, i) in layout.dots"
              :key="i"
              :cx="d.x"
              :cy="d.y"
              :r="hover === i ? 5 : 3.2"
              :class="curve[i].profit >= 0 ? 'fst-dot' : 'fst-dot fst-dot-neg'"
            />
            <rect
              v-for="(d, i) in layout.dots"
              :key="`h${i}`"
              :x="d.x - step / 2"
              :y="0"
              :width="step"
              :height="H"
              fill="transparent"
              @mouseenter="hover = i"
            />
          </svg>
          <span class="fst-axis fst-axis-top">{{ signed(layout.max) }}</span>
          <span v-if="curve.length" class="fst-axis fst-axis-bot">{{ signed(layout.min) }}</span>
          <div v-if="hover != null && curve[hover]" class="fst-tip" :style="tipStyle">
            <b>{{ tr("Run", "Run") }} {{ curve[hover].run }}</b>
            <span v-if="curve[hover].name"> · {{ curve[hover].name }}</span>
            <div>{{ tr("Cette run", "This run") }} : <b :class="curve[hover].profit < 0 ? 'fm-bad' : 'fm-ok'">{{ signed(curve[hover].profit) }}</b> div</div>
            <div>{{ tr("Cumul", "Total") }} : <b>{{ signed(curve[hover].cumulative) }}</b> div</div>
            <div v-if="curve[hover].perHour != null">{{ signed(curve[hover].perHour!) }} div/h</div>
          </div>
        </div>
      </div>

      <!-- comparison of the sessions -->
      <div class="fst-card fst-tablecard">
        <span class="fm-cap">{{ tr("Comparaison des sessions (clic : choisir la session)", "Sessions compared (click: pick the session)") }}</span>
        <div class="fst-table">
          <table>
            <thead>
              <tr>
                <th v-for="c in COLS" :key="c.key" :class="{ on: sortKey === c.key, num: c.key !== 'title' }" @click="sortBy(c.key)">
                  {{ isFr ? c.fr : c.en }}<i v-if="sortKey === c.key" :class="desc ? 'fas fa-caret-down' : 'fas fa-caret-up'"></i>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.id" :class="{ cur: r.id === sess.id }" @click="selectSession(r.id)">
                <td>{{ r.title }}</td>
                <td class="num">{{ r.maps }}</td>
                <td class="num">{{ r.maps ? clock(r.timeMs) : "—" }}</td>
                <td class="num">{{ r.avgMapMs != null ? clock(r.avgMapMs) : "—" }}</td>
                <td class="num">{{ num(r.invested) }}</td>
                <td class="num">{{ num(r.gained) }}</td>
                <td class="num" :class="r.profit < 0 ? 'fm-bad' : 'fm-ok'">{{ signed(r.profit) }}</td>
                <td class="num">{{ r.profitPerMap != null ? signed(r.profitPerMap) : "—" }}</td>
                <td class="num">{{ r.breakEven != null ? num(r.breakEven) : "—" }}</td>
                <td class="num">{{ r.perHour != null ? signed(r.perHour) : "—" }}</td>
                <td class="num">{{ r.realPerHour != null ? signed(r.realPerHour) : "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, watch } from "vue";
import { tr, isFrench } from "@/web/atziri-lang";
import FarmViewSwitch from "./FarmViewSwitch.vue";
import { farm, session as sess, selectSession } from "./atziri-farm";
import {
  sessionCurve,
  sessionRows,
  sortRows,
  curveLayout,
  breakEven,
  topLoots,
  gainsByType,
  realTime,
  topSessions,
  loadPauseMin,
  PAUSE_KEY,
  type SortKey,
  type GainPart,
} from "./atziri-farm-stats";
import { LOOT_TYPES } from "./atziri-farm-loot";
import { farmView, focusFarmMap } from "./atziri-hub";

const isFr = computed(() => isFrench());
const W = 1000;
const H = 220;
const PAD = 24;

// running maps change the time: refreshed every few seconds
const now = shallowRef(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 5000)));
onUnmounted(() => timer && clearInterval(timer));

const curve = computed(() => sessionCurve(sess.value, now.value));
const layout = computed(() => curveLayout(curve.value, W, H, PAD));
const step = computed(() => (curve.value.length > 1 ? (W - 2 * PAD) / (curve.value.length - 1) : W));

const hover = shallowRef<number | null>(null);
const tipStyle = computed(() => {
  const d = hover.value != null ? layout.value.dots[hover.value] : null;
  if (!d) return {};
  const left = (d.x / W) * 100;
  return { left: `${Math.min(80, Math.max(2, left))}%`, top: `${Math.max(0, (d.y / H) * 100 - 8)}%` };
});

const COLS: Array<{ key: SortKey; fr: string; en: string }> = [
  { key: "title", fr: "Session", en: "Session" },
  { key: "maps", fr: "Maps", en: "Maps" },
  { key: "timeMs", fr: "Temps", en: "Time" },
  { key: "avgMapMs", fr: "Moy. / map", en: "Avg / map" },
  { key: "invested", fr: "Investi", en: "Invested" },
  { key: "gained", fr: "Gagné", en: "Gained" },
  { key: "profit", fr: "Profit", en: "Profit" },
  { key: "profitPerMap", fr: "Profit / map", en: "Profit / map" },
  { key: "breakEven", fr: "Seuil / map", en: "Break-even / map" },
  { key: "perHour", fr: "div/h map", en: "div/h maps" },
  { key: "realPerHour", fr: "div/h réel", en: "real div/h" },
];
const sortKey = shallowRef<SortKey>("perHour");
const desc = shallowRef(true);
function sortBy(k: SortKey) {
  if (sortKey.value === k) desc.value = !desc.value;
  else {
    sortKey.value = k;
    desc.value = k !== "title";
  }
}
const pauseMin = shallowRef(loadPauseMin());
watch(pauseMin, (v) => {
  if (!Number.isFinite(v) || v < 1) return;
  try {
    localStorage.setItem(PAUSE_KEY, String(v));
  } catch {
    // storage unavailable
  }
});
const rows = computed(() =>
  sortRows(sessionRows(farm.value.sessions, now.value, pauseMin.value || 10), sortKey.value, desc.value),
);
const be = computed(() => breakEven(sess.value));
const real = computed(() => realTime(sess.value, now.value, pauseMin.value || 10));
const realTitle = computed(() =>
  tr(
    "Profit par heure réelle : du début de la 1re map à la fin de la dernière, repaire et trade compris ; un arrêt plus long que le seuil de pause ne compte pas",
    "Profit per real hour: from the start of the first map to the end of the last one, hideout and trade included; a stop longer than the pause threshold does not count",
  ),
);
const best = computed(() => topLoots(sess.value, 5));
// podium: unsorted rows, the ranking is its own
const podium = computed(() => topSessions(sessionRows(farm.value.sessions, now.value, pauseMin.value || 10)));
const MEDALS = ["#e7b86a", "#c0c6cf", "#c4824a"];
const parts = computed(() => gainsByType(sess.value));
function typeOf(id: GainPart["id"]) {
  return LOOT_TYPES.find((t) => t.id === id)!;
}
function label(id: GainPart["id"]) {
  const t = typeOf(id);
  return isFr.value ? t.fr : t.en;
}
function pct(v: number | null) {
  return v == null ? "—" : `${Math.round(v * 100)} %`;
}
/** a best loot clicked: the Journal opens on its line */
function openInJournal(mapId: number) {
  focusFarmMap.value = { id: mapId, n: (focusFarmMap.value?.n ?? 0) + 1 };
  farmView.value = "journal";
}
const curRow = computed(() => rows.value.find((r) => r.id === sess.value.id));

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
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}
</script>

<style lang="postcss">
.fm.fst > .fm-wrap {
  overflow-y: auto;
  min-height: 0;
  max-height: 100%;
}
.fst-card {
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 10px 12px;
  background: rgb(var(--c-gray-900) / 0.55);
  flex-shrink: 0;
}
.fst-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.fst-hint {
  font-size: 0.72rem;
}
.fst-chart {
  position: relative;
  height: 240px;
  margin-top: 6px;
}
.fst-svg {
  width: 100%;
  height: 100%;
  display: block;
}
.fst-zero {
  stroke: var(--line);
  stroke-dasharray: 4 4;
  vector-effect: non-scaling-stroke;
}
.fst-line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.fst-dot {
  fill: var(--accent);
}
.fst-dot-neg {
  fill: #d9584a;
}
.fst-axis {
  position: absolute;
  left: 2px;
  font: 600 0.7rem "IBM Plex Mono", ui-monospace, monospace;
  color: var(--muted);
}
.fst-axis-top {
  top: 4px;
}
.fst-axis-bot {
  bottom: 4px;
}
.fst-empty {
  padding: 40px 0;
  text-align: center;
}
.fst-tip {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 6px 10px;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: rgb(var(--c-gray-900) / 0.96);
  font-size: 0.8rem;
  white-space: nowrap;
  pointer-events: none;
  z-index: 3;
}
.fst-table {
  margin-top: 6px;
  overflow-x: auto;
}
.fst-table table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}
.fst-table th {
  text-align: left;
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
  padding: 6px 8px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  white-space: nowrap;
  user-select: none;
}
.fst-table th.on {
  color: var(--accent);
}
.fst-table th i {
  margin-left: 4px;
}
.fst-table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}
.fst-table .num {
  text-align: right;
  font-family: "IBM Plex Mono", ui-monospace, monospace;
}
.fst-table tbody tr {
  cursor: pointer;
}
.fst-table tbody tr:hover {
  background: rgb(var(--c-gray-700) / 0.25);
}
.fst-table tbody tr.cur {
  background: rgb(var(--c-blue-400) / 0.08);
  box-shadow: inset 3px 0 var(--accent);
}

.fst-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  flex-shrink: 0;
}
.fst-mini {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.fst-big {
  font-size: 1.05rem;
}
.fst-pause {
  width: 3.6rem !important;
  padding: 2px 6px !important;
  display: inline-block;
}
.fst-gross {
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.2;
  stroke-dasharray: 5 4;
  opacity: 0.7;
  vector-effect: non-scaling-stroke;
}
.ar-hub .fst-loot {
  display: grid;
  grid-template-columns: 4.8rem minmax(0, 1fr);
  column-gap: 8px;
  text-align: left;
  padding: 3px 4px;
  border-radius: 6px;
}
.ar-hub .fst-loot:hover {
  background: rgb(var(--c-gray-700) / 0.3);
}
.fst-loot-v {
  font-family: "IBM Plex Mono", ui-monospace, monospace;
  color: var(--accent);
}
.fst-loot-n {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fst-loot-m {
  grid-column: 2;
  font-size: 0.72rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fst-bar {
  display: flex;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  background: rgb(var(--c-gray-700) / 0.3);
}
.fst-bar span {
  height: 100%;
}
.fst-part {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  gap: 6px;
  align-items: center;
  font-size: 0.8rem;
}
.fst-part i {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}
.fst-podium {
  flex-shrink: 0;
}
.fst-podium-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 6px;
}
.ar-hub .fst-medal {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-left: 3px solid var(--medal);
  border-radius: 8px;
  text-align: left;
}
.ar-hub .fst-medal:hover,
.ar-hub .fst-medal.cur {
  background: rgb(var(--c-gray-700) / 0.25);
}
.fst-rank {
  color: var(--medal);
  font-weight: 700;
  font-size: 0.8rem;
}
.fst-medal-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
