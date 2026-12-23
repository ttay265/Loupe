<script setup lang="ts">
import type { FilterNumeric } from "@/web/price-check/filters/interfaces";
import Icon from "./Icon.vue";

const props = withDefaults(defineProps<{ label: string; filter: FilterNumeric; sign?: string }>(), { sign: "≥" });
function bump(by: number) {
  props.filter.value = Math.max(0, props.filter.value + by);
  props.filter.disabled = false;
}
</script>
<template>
  <span class="chip" :class="{ on: !filter.disabled }" @wheel.prevent.stop="bump(-Math.sign($event.deltaY))">
    <button type="button" role="checkbox" :aria-checked="!filter.disabled" class="name"
      @click="filter.disabled = !filter.disabled" @keydown.up.prevent="bump(1)" @keydown.down.prevent="bump(-1)">{{ label }} {{ sign }} {{ filter.value }}</button>
    <button type="button" class="step" tabindex="-1" :aria-label="`${label} −1`" @click="bump(-1)"><Icon name="minus" :size="12" /></button>
    <button type="button" class="step" tabindex="-1" :aria-label="`${label} +1`" @click="bump(1)"><Icon name="plus" :size="12" /></button>
  </span>
</template>
<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  height: calc(1.9375 * var(--fs));
  border-radius: 6px;
  background: var(--sunk);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--line) 70%, transparent);
  color: var(--soft);
}
.chip.on {
  background: var(--mint-dim);
  box-shadow: inset 0 0 0 1px var(--mint);
  color: var(--text);
}
.name {
  height: 100%;
  padding: 0 0.25rem 0 0.625rem;
}
.step {
  height: 100%;
  width: 1.5rem;
  display: grid;
  place-items: center;
  color: var(--faint);
}
.step:last-child {
  margin-right: 0.125rem;
}
.step:hover,
.name:hover {
  color: var(--text);
}
</style>
