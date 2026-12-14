<template>
  <!-- Atziri Exchange: Divine / Chaos / Exalted converter at poe.ninja rates -->
  <div class="ar-converter" :title="boxTitle">
    <input
      v-model.number="amount"
      type="number"
      min="0"
      step="any"
      class="ar-search ar-conv-input"
    />
    <div class="ar-conv-from">
      <button
        v-for="c in CURRENCIES"
        :key="c.id"
        type="button"
        :aria-pressed="from === c.id"
        :title="tr(c.label, c.labelEn)"
        @click="from = c.id"
      >
        <img :src="c.icon" alt="" />
      </button>
    </div>
    <span v-if="!anyPair" class="ar-conv-eq">=</span>
    <div class="ar-conv-out">
      <template v-for="line in lines" :key="line.id">
        <span v-if="line.big" class="ar-conv-val ar-conv-pair">
          {{ fmt(amount) }}
          <img :src="ICON[line.big]" alt="" />
          <span class="ar-conv-eq">=</span>
          <b>{{ line.value }}</b>
          <img :src="ICON[line.small!]" alt="" />
        </span>
        <span v-else class="ar-conv-val">
          {{ line.value }}
          <img :src="ICON[line.id]" alt="" />
        </span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { displayRounding } from "@/web/background/Prices";
import { rates, CURRENCY_ICONS } from "./atziri-money";
import { tr } from "@/web/atziri-lang";
import { useLeagues } from "@/web/background/Leagues";

const leagues = useLeagues();

type Cur = "div" | "chaos" | "exalted";
const CURRENCIES: Array<{ id: Cur; label: string; labelEn: string; icon: string }> = [
  { id: "div", label: "Orbe divin", labelEn: "Divine Orb", icon: CURRENCY_ICONS.div },
  { id: "chaos", label: "Orbe du chaos", labelEn: "Chaos Orb", icon: CURRENCY_ICONS.chaos },
  { id: "exalted", label: "Orbe exalté", labelEn: "Exalted Orb", icon: CURRENCY_ICONS.exalted },
];

const amount = shallowRef(1);
const from = shallowRef<Cur>("div");

/** Value of one unit in Divine Orbs */
function perDivine(c: Cur): number | undefined {
  if (c === "div") return 1;
  return c === "chaos" ? rates.value.chaos : rates.value.exalted;
}

const ICON = Object.fromEntries(CURRENCIES.map((c) => [c.id, c.icon])) as Record<Cur, string>;

const fmt = (n: number) => (Number.isFinite(n) ? displayRounding(n, true, true) : "—");

/**
 * One line per other currency. When the selected orb is the most valuable,
 * plain "= N orb" lines (as before). Otherwise every line reads
 * "amount bigger orb = N smaller orb", so the numbers never go below 1.
 */
type Line = { id: Cur; value: string; big?: Cur; small?: Cur };

const lines = computed<Line[]>(() => {
  const a = amount.value;
  const sel = from.value;
  const fr = perDivine(sel);
  const others = CURRENCIES.filter((c) => c.id !== sel).map((c) => c.id);
  const ok = !!fr && Number.isFinite(a) && others.every((id) => perDivine(id));
  if (!ok) return others.map((id) => ({ id, value: "—" }));
  // fewer units per divine = more valuable orb
  const selIsBiggest = others.every((id) => fr! <= perDivine(id)!);
  return others.map((id) => {
    const to = perDivine(id)!;
    if (selIsBiggest) return { id, value: fmt((a / fr!) * to) };
    return fr! <= to
      ? { id, value: fmt((a / fr!) * to), big: sel, small: id }
      : { id, value: fmt((a / to) * fr!), big: id, small: sel };
  });
});

const anyPair = computed(() => lines.value.some((l) => l.big));

// rates missing: say so instead of a silent "—"
const ratesMissing = computed(() => !rates.value.chaos || !rates.value.exalted);
const boxTitle = computed(() => {
  if (!ratesMissing.value)
    return tr("Convertisseur au taux poe.ninja du moment", "Converter at the current poe.ninja rate");
  const league = leagues.selectedId.value ?? "?";
  return tr(`Taux indisponibles pour ${league}`, `Rates unavailable for ${league}`);
});
</script>
