<script setup lang="ts">
import { computed, ref } from "vue";
import { setBound, toggle } from "../state/check";
import type { Row } from "../logic/rows";
import { t } from "../i18n";
import Icon from "./Icon.vue";
import RollBar from "./RollBar.vue";

const props = defineProps<{ row: Row }>();
const emit = defineEmits<{ submit: [] }>();

const on = computed(() => !props.row.stat.disabled);
const roll = computed(() => props.row.stat.roll);
const other = computed(() => (props.row.side === "min" ? "max" : "min"));
const both = ref(typeof roll.value?.[other.value] === "number");
const isEmpty = computed(() => props.row.stat.tradeId[0] === "item.has_empty_modifier");
const text = computed(() =>
  isEmpty.value
    ? t(`mods.empty.${props.row.stat.option!.value as 0 | 1 | 2}`, { n: roll.value!.value })
    : props.row.text,
);
const tier = computed(() => props.row.tiers[0]);
const limit = (side: "min" | "max") => `${text.value.trim()}, ${t(side === "min" ? "mods.min" : "mods.max")}`;
const sides = computed(() => (both.value ? (["min", "max"] as const) : [props.row.side]));

function input(side: "min" | "max", e: Event) {
  const v = (e.target as HTMLInputElement).value;
  setBound(props.row, side, v === "" ? "" : Number(v));
}
function wheel(side: "min" | "max", e: WheelEvent) {
  const now = roll.value![side];
  if (typeof now !== "number") return;
  const step = roll.value!.dp ? 0.1 : Math.abs(now) >= 200 ? 10 : 1;
  setBound(props.row, side, Math.round((now - Math.sign(e.deltaY) * step) * 100) / 100);
}
function addOther() {
  both.value = true;
  const v = roll.value!.default[other.value];
  setBound(props.row, other.value, v);
}
</script>
<template>
  <div class="row" :class="{ on }">
    <button type="button" class="pick" role="checkbox" :aria-checked="on" @click="toggle(row)">
      <span class="box"><Icon name="check" :size="12" /></span>
      <span class="text" :lang="isEmpty ? undefined : 'en'">{{ text }}<em v-if="row.mark" :class="row.mark.toLowerCase()">{{ row.mark }}</em></span>
    </button>
    <span class="tier" :class="tier ? `t${Math.min(tier, 4)}` : undefined" :title="row.tiers.map((x) => `T${x}`).join(' + ')">
      {{ tier ? `T${tier}` : "" }}<sup v-if="row.tiers.length > 1">{{ row.tiers.length }}</sup>
    </span>
    <span v-if="roll" class="bounds">
      <label v-for="s in sides" :key="s">
        <button type="button" :disabled="both" :aria-label="t('mods.other', { side: t(row.side === 'min' ? 'mods.above' : 'mods.below') })"
          :title="both ? undefined : t('mods.other', { side: t(row.side === 'min' ? 'mods.above' : 'mods.below') })"
          @click.prevent="addOther">{{ s === "min" ? "≥" : "≤" }}</button>
        <input type="number" :aria-label="limit(s)" :value="roll[s]" :step="roll.dp ? 0.1 : 1" @input="input(s, $event)"
          @focus="($event.target as HTMLInputElement).select()" @keydown.enter="emit('submit')"
          @wheel.prevent.stop="wheel(s, $event)" />
      </label>
    </span>
    <RollBar v-if="row.range && roll" class="slider" :row="row" />
  </div>
</template>
<style scoped>
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) calc(1.75 * var(--fs)) auto;
  align-items: center;
  column-gap: 0.5rem;
  padding: 0.1875rem 1.25rem;
}
.row:hover {
  background: color-mix(in srgb, var(--text) 4%, transparent);
}
.pick {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  min-height: calc(1.6875 * var(--fs));
  padding: 0.1875rem 0;
  min-width: 0;
}
.box {
  flex: none;
  width: calc(1.0625 * var(--fs));
  height: calc(1.0625 * var(--fs));
  margin-top: calc(0.09 * var(--fs));
  display: grid;
  place-items: center;
  border: 1.5px solid var(--edge);
  border-radius: 3px;
  color: transparent;
  transition: background-color 0.12s, border-color 0.12s;
}
.pick:hover .box {
  border-color: var(--mint);
}
.on .box {
  background: var(--mint);
  border-color: var(--mint);
  color: var(--on-mint);
}
.text {
  color: var(--soft);
  transition: color 0.12s;
  text-wrap: pretty;
}
.on .text {
  color: var(--text);
}
em {
  font-style: normal;
  font-size: 0.875em;
  margin-left: 0.375rem;
  color: var(--faint);
}
em.fractured {
  color: var(--fractured);
}
em.desecrated {
  color: var(--desecrated);
}
em.corrupted {
  color: var(--rust);
}
.tier {
  font-weight: 600;
  color: var(--faint);
  text-align: right;
}
.tier sup {
  font-size: 0.7em;
  font-weight: 500;
  margin-left: 1px;
  line-height: 0;
}
.t1 {
  color: var(--brass);
}
.t2 {
  color: var(--fractured);
}
.bounds {
  display: flex;
  gap: 2px;
}
label {
  display: flex;
  align-items: center;
  background: var(--sunk);
  border-radius: 4px;
  box-shadow: inset 0 0 0 1px var(--line);
  height: calc(1.6875 * var(--fs));
}
label:focus-within {
  box-shadow: inset 0 0 0 2px var(--mint);
}
label button {
  min-width: 1.5rem;
  height: 100%;
  text-align: center;
  color: var(--faint);
}
label button:not(:disabled):hover {
  color: var(--mint);
}
input {
  width: calc(3 * var(--fs));
  background: none;
  border: 0;
  outline: 0;
  padding: 0 0.375rem 0 0.125rem;
  text-align: right;
  color: var(--soft);
}
.on input {
  color: var(--text);
}
.slider {
  grid-column: 1 / 2;
  margin: -0.1875rem 0 0 calc(1.0625 * var(--fs) + 0.625rem);
}
.row:not(.on) .slider {
  opacity: 0.55;
}
.row:not(.on) .slider:hover {
  opacity: 1;
}
</style>
