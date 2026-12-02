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
        <span class="fm-cap">div/h</span>
        <b class="fm-mono">{{ curRow && curRow.perHour != null ? signed(curRow.perHour) : "—" }}</b>
      </div>

      <!-- profit curve -->
      <div class="fst-card">
        <div class="fst-title">
          <span class="fm-cap">{{ tr("Profit cumulé, run après run", "Cumulative profit, run after run") }}</span>
          <span class="fm-muted fst-hint">{{ tr("investissement réparti sur les runs jouées", "investment spread over the runs played") }}</span>
        </div>
        <div ref="box" class="fst-chart" @mouseleave="hover = null">
          <p v-if="!curve.length" class="fm-muted fst-empty">
            {{ tr("Aucune run jouée dans cette session (les lignes « en attente » ne comptent pas).", "No run played in this session (waiting lines do not count).") }}
          </p>
          <svg v-else :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" class="fst-svg">
            <line :x1="PAD" :x2="W - PAD" :y1="layout.zeroY" :y2="layout.zeroY" class="fst-zero" />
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
                <td class="num">{{ r.perHour != null ? signed(r.perHour) : "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from "vue";
import { tr, isFrench } from "@/web/atziri-lang";
import FarmViewSwitch from "./FarmViewSwitch.vue";
import { farm, session as sess, selectSession } from "./atziri-farm";
import { sessionCurve, sessionRows, sortRows, curveLayout, type SortKey } from "./atziri-farm-stats";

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
  { key: "perHour", fr: "div/h", en: "div/h" },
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
const rows = computed(() => sortRows(sessionRows(farm.value.sessions, now.value), sortKey.value, desc.value));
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
</style>
