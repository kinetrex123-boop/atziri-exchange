<template>
  <!-- Atziri Exchange: Ritual rewards, list sorted by market price -->
  <div v-if="state" class="rt-panel">
    <div class="rt-head">
      <b>{{ tr("Rituel · Faveurs", "Ritual · Favours") }}</b>
      <span v-if="total > 0" class="rt-total">{{ tr("Total", "Total") }} {{ money(total).text }}
        <img :src="money(total).icon" class="rt-cur" /></span>
    </div>
    <table>
      <tr v-for="e in rows" :key="e.id">
        <td class="rt-name">{{ e.label }}</td>
        <td class="rt-price">
          <template v-if="e.pending">…</template>
          <template v-else-if="e.value != null">
            {{ e.low ? "~" : "" }}{{ money(e.value).text }}
            <img :src="money(e.value).icon" class="rt-cur" />
          </template>
          <template v-else>—</template>
        </td>
      </tr>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { tr } from "@/web/atziri-lang";
import { formatDivines } from "./atziri-money";
import { ritual as state } from "./atziri-ritual";

function money(div: number) {
  const f = formatDivines(div);
  if (f.divText) return { text: f.divText, icon: "/images/divine.png" };
  return { text: f.chaosText, icon: f.chaosIcon };
}

const rows = computed(() =>
  [...(state.value?.entries ?? [])].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)),
);
const total = computed(() =>
  (state.value?.entries ?? []).reduce((sum, e) => sum + (e.value ?? 0), 0),
);
</script>

<style lang="postcss">
.rt-panel {
  position: absolute;
  left: 43%;
  top: 12%;
  width: 340px;
  pointer-events: none;
  z-index: 990;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #a8743f;
  background: rgba(14, 10, 7, 0.94);
  color: #f0dcb4;
  font-size: 14px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
}
.rt-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  color: #e7b86a;
}
.rt-total {
  color: #ffe7b3;
}
.rt-panel table {
  width: 100%;
  border-collapse: collapse;
}
.rt-panel td {
  padding: 3px 4px;
  border-bottom: 1px solid #2a2016;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.rt-price {
  text-align: right;
}
.rt-name {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rt-cur {
  display: inline-block;
  width: 16px;
  height: 16px;
  object-fit: contain;
  vertical-align: -3px;
}
</style>
