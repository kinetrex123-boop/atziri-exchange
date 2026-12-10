<template>
  <!-- Atziri Exchange: price alert of the Economy favorites, over the game -->
  <div v-if="toast" :key="toast.id" class="pa-toast">
    <div class="pa-head">
      <i class="fas fa-star"></i>
      {{ tr("Alerte prix", "Price alert") }}
    </div>
    <div v-for="it in toast.items" :key="it.key" class="pa-item">
      <img v-if="it.icon" :src="it.icon" class="pa-icon" />
      <div class="pa-body">
        <div class="pa-line">
          <span class="pa-name">
            {{ it.change >= 0 ? "▲" : "▼" }} {{ it.name }}
          </span>
          <span :class="it.change >= 0 ? 'pa-up' : 'pa-down'">
            {{ it.change >= 0 ? "+" : "−"
            }}{{ Math.abs(it.change).toFixed(0) }} %
          </span>
        </div>
        <div class="pa-sub">
          {{ it.fromText }} → {{ it.toText }} ·
          {{ tr("seuil", "threshold") }} {{ it.threshold }} %
        </div>
      </div>
    </div>
    <div class="pa-bar" :style="{ animationDuration: `${TOAST_MS}ms` }"></div>
  </div>
</template>

<script setup lang="ts">
import { tr } from "@/web/atziri-lang";
import { priceToast as toast, TOAST_MS } from "./atziri-favorites";
</script>

<style lang="postcss">
.pa-toast {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 300px;
  z-index: 991;
  pointer-events: none;
  border-radius: 8px;
  border: 1px solid #a8743f;
  background: rgba(14, 10, 7, 0.94);
  color: #f0dcb4;
  font-size: 13px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}
.pa-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-bottom: 1px solid rgba(168, 116, 63, 0.45);
  color: #e7b86a;
  font-weight: 600;
}
.pa-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
}
.pa-item + .pa-item {
  border-top: 1px solid rgba(107, 82, 51, 0.5);
}
.pa-icon {
  width: 30px;
  height: 30px;
  object-fit: contain;
  flex: none;
}
.pa-body {
  min-width: 0;
  flex: 1;
}
.pa-line {
  display: flex;
  gap: 8px;
  font-weight: 600;
}
.pa-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pa-up {
  color: #9cc46f;
}
.pa-down {
  color: #d9584a;
}
.pa-sub {
  font-size: 12px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}
.pa-bar {
  height: 3px;
  background: #e7b86a;
  transform-origin: left;
  animation-name: pa-shrink;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}
@keyframes pa-shrink {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}
</style>
