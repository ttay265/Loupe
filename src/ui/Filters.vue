<script setup lang="ts">
import { computed } from "vue";
import { check, rows, setTolerance, tab } from "../state/check";
import { maxUsefulItemLevel } from "@/web/price-check/filters/common";
import type { FilterNumeric } from "@/web/price-check/filters/interfaces";
import { t, type Key } from "../i18n";
import NumChip from "./NumChip.vue";
import Seg from "./Seg.vue";

const c = computed(() => check.value!);
const f = computed(() => tab.value!.filters);
const isBase = computed(() => c.value.active === "base");

const scope = computed({
  get: () => (f.value.searchRelaxed && !f.value.searchRelaxed.disabled ? "any" : "exact"),
  set: (v) => (f.value.searchRelaxed!.disabled = v === "exact"),
});
const scopes = computed(() => [
  { value: "exact", label: t("filter.exact", { base: c.value.base }) },
  { value: "any", label: t("filter.any", { category: c.value.item.category ?? "" }) },
]);

const rarity = computed({
  get: () => f.value.rarity!.value,
  set: (v) => (f.value.rarity!.value = v),
});
const rarities = (["normal", "magic", "nonunique"] as const).map((value) => ({
  value: value as string,
  label: t(`rarity.${value}`),
}));

/** Mốc ilvl hay dùng khi mua phôi, cộng ilvl của chính món này. */
const levels = computed(() => {
  const cap = maxUsefulItemLevel(c.value.item.category);
  const own = Math.min(c.value.item.itemLevel ?? cap, cap);
  const steps = new Set([65, 75, 79, 81, 82].filter((l) => l <= cap));
  steps.add(own);
  return [
    { value: 0, label: t("filter.ilvlAny") },
    ...[...steps].sort((a, b) => a - b).map((l) => ({
      value: l,
      label: `${l}+`,
    })),
  ];
});
const level = computed({
  get: () => (f.value.itemLevel && !f.value.itemLevel.disabled ? f.value.itemLevel.value : 0),
  set(v) {
    const il = f.value.itemLevel!;
    il.disabled = v === 0;
    if (v) il.value = v;
  },
});

type Numeric = [Key, FilterNumeric | undefined, string?];
const numbers = computed(() =>
  (
    [
      ["filter.ilvl", isBase.value ? undefined : f.value.itemLevel],
      ["filter.quality", f.value.quality],
      ["filter.sockets", f.value.augmentSockets],
      ["filter.reqLevel", f.value.requires?.level, "≤"],
      ["filter.gemLevel", f.value.gemLevel],
      ["filter.gemSockets", f.value.socketNumber],
      ["filter.mapTier", f.value.mapTier, "="],
      ["filter.areaLevel", f.value.areaLevel],
      ["filter.points", f.value.awardedAscendancyPoints],
      ["filter.stack", f.value.stackSize],
      ["filter.unidTier", f.value.unidentifiedTier as FilterNumeric | undefined],
    ] as Numeric[]
  ).filter((n): n is [Key, FilterNumeric, string?] => Boolean(n[1])),
);

type Corrupt = "no" | "any" | "yes";
const NEXT: Record<Corrupt, Corrupt> = { no: "any", any: "yes", yes: "no" };
const corrupt = computed<Corrupt>(() => {
  const x = f.value.corrupted;
  if (!x) return "any";
  return !x.value ? "no" : x.exact ? "yes" : "any";
});
const canCorrupt = computed(
  () => c.value.active !== "exact" && !c.value.item.isUnidentified,
);
function cycleCorrupt() {
  const to = NEXT[corrupt.value];
  f.value.corrupted =
    to === "any" ? undefined : { value: to === "yes", exact: to === "yes", twice: true };
}

const toggles = computed(() =>
  (
    [
      ["filter.mirrored", f.value.mirrored],
      ["filter.sanctified", f.value.sanctified],
      ["filter.unid", f.value.unidentified],
      ["filter.foil", f.value.foil],
    ] as Array<[Key, { disabled: boolean } | undefined]>
  ).filter((x): x is [Key, { disabled: boolean }] => Boolean(x[1])),
);

const STEPS = [0, 5, 10, 15, 20, 30, 40];
const canTune = computed(
  () => c.value.active !== "base" && c.value.active !== "exact" && rows.value.some((r) => r.stat.roll),
);
const tune = (dir: 1 | -1) => {
  const now = c.value.tolerance;
  const next = dir > 0 ? STEPS.find((s) => s > now) : STEPS.findLast((s) => s < now);
  if (next !== undefined) setTolerance(next);
};
</script>
<template>
  <div class="filters">
    <Seg v-if="f.searchRelaxed && c.active !== 'exact'" v-model="scope" :options="scopes" fill />
    <template v-if="isBase">
      <Seg v-if="f.itemLevel" v-model="level" :options="levels" fill :aria-label="t('filter.ilvl')" class="ilvl" />
      <Seg v-if="f.rarity" v-model="rarity" :options="rarities" fill />
    </template>
    <div class="chips">
      <NumChip v-for="[key, filter, sign] in numbers" :key="key" :label="t(key)" :filter="filter" :sign="sign" />
      <button v-if="canCorrupt" type="button" class="chip" :class="{ on: corrupt !== 'any' }" @click="cycleCorrupt">
        {{ t(`corrupt.${corrupt}`) }}
      </button>
      <button v-for="[key, x] in toggles" :key="key" type="button" class="chip" role="checkbox"
        :aria-checked="!x.disabled" :class="{ on: !x.disabled }" @click="x.disabled = !x.disabled">{{ t(key) }}</button>
      <span v-if="canTune" class="tune" :title="t('tolerance.hint')" @wheel.prevent.stop="tune($event.deltaY > 0 ? 1 : -1)">
        {{ t("tolerance") }}
        <button type="button" :disabled="c.tolerance <= STEPS[0]" aria-label="−" @click="tune(-1)">−</button>
        <b>{{ c.tolerance }}%</b>
        <button type="button" :disabled="c.tolerance >= STEPS.at(-1)!" aria-label="+" @click="tune(1)">+</button>
      </span>
    </div>
  </div>
</template>
<style scoped>
.filters {
  display: grid;
  gap: 0.375rem;
  padding: 0.5rem 1rem 0.25rem;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  align-items: center;
}
.chip {
  height: 1.75rem;
  padding: 0 0.625rem;
  border-radius: 4px;
  background: var(--sunk);
  color: var(--soft);
}
.chip:hover {
  color: var(--text);
}
.chip.on {
  background: var(--mint-dim);
  color: var(--text);
}
.tune {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.125rem;
  color: var(--faint);
}
.tune b {
  font-weight: 600;
  color: var(--text);
  min-width: 2rem;
  text-align: center;
}
.tune button {
  width: 1.25rem;
  height: 1.5rem;
  text-align: center;
  border-radius: 3px;
  color: var(--soft);
}
.tune button:hover:not(:disabled) {
  background: var(--raised);
}
.tune button:disabled {
  opacity: 0.35;
}
</style>
